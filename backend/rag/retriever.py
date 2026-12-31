# rag/retriever.py
"""
RAG Retriever - Uses ChromaDB for retrieval.
ChromaDB uses its own built-in embeddings for fast local retrieval.
"""

from typing import Dict, List, Optional
from threading import Lock
import logging, os, re
from rag.config import CHROMA_PERSIST_DIR

logger = logging.getLogger(__name__)
MAX_DISTANCE = float(os.getenv("RAG_MAX_DISTANCE", "1.25"))

from rag.config import COLLECTION_NAME, TOP_K_RESULTS
from rag.knowledge_base import KnowledgeBase


class RAGRetriever:
    """
    Retrieval Augmented Generation system using ChromaDB when available,
    with keyword fallback for environments where ChromaDB cannot initialize.
    """

    def __init__(self):
        self.knowledge_base = KnowledgeBase()
        self.collection = None
        self._initialized = False
        self._setup_vector_store()

    def _setup_vector_store(self):
        """Setup ChromaDB vector store with built-in embeddings."""
        if os.getenv("RAG_BACKEND", "chroma") == "keyword":
            logger.info("retrieval backend=keyword")
            return

        try:
            import chromadb

            self.client = chromadb.PersistentClient(path=CHROMA_PERSIST_DIR)
            self.collection = self.client.get_or_create_collection(
                name=COLLECTION_NAME + "_practice_v2",
                metadata={"description": "Speech analysis knowledge base"},
            )

            self._index_documents()

            self._initialized = True
            logger.info("retrieval backend=chroma documents=%d", self.collection.count())
        except Exception as e:
            logger.warning("Vector store unavailable (%s)", type(e).__name__)
            self._initialized = False

    def _index_documents(self):
        """Index knowledge base documents into ChromaDB."""
        if self.collection is None:
            return

        documents = self.knowledge_base.get_all_documents()
        saved = self.collection.get(include=["documents", "metadatas"])
        existing = dict(zip(saved["ids"], zip(saved["documents"], saved["metadatas"])))
        obsolete = set(existing) - {d["id"] for d in documents}
        if obsolete:
            self.collection.delete(ids=list(obsolete))

        def meta(d):
            return {k: d[k] for k in ("category", "source")}

        documents = [d for d in documents if existing.get(d["id"]) != (d["content"], meta(d))]
        if not documents:
            return
        self.collection.upsert(
            documents=[doc["content"] for doc in documents],
            ids=[doc["id"] for doc in documents],
            metadatas=[meta(doc) for doc in documents],
        )
        logger.info("retrieval updated=%d", len(documents))

    def retrieve(
        self,
        query: str,
        top_k: int = TOP_K_RESULTS,
        category_filter: Optional[str] = None,
    ) -> List[Dict]:
        """Retrieve relevant documents for a query."""
        if not self._initialized or self.collection is None:
            return self._fallback_retrieve(query, top_k, category_filter)

        try:
            where_filter = {"category": category_filter} if category_filter else None
            results = self.collection.query(
                query_texts=[query],
                n_results=top_k,
                where=where_filter,
            )

            retrieved_docs = []
            if results and results["documents"]:
                for i, doc in enumerate(results["documents"][0]):
                    if results["distances"][0][i] > MAX_DISTANCE:
                        continue
                    retrieved_docs.append(
                        {
                            "content": doc,
                            "source": results["metadatas"][0][i].get("source"),
                            "id": results["ids"][0][i] if results["ids"] else None,
                            "category": (
                                results["metadatas"][0][i].get("category")
                                if results["metadatas"]
                                else None
                            ),
                            "distance": (
                                results["distances"][0][i] if results.get("distances") else None
                            ),
                        }
                    )

            logger.info("retrieval category=%s accepted=%d", category_filter, len(retrieved_docs))
            return retrieved_docs
        except Exception as e:
            logger.warning("Retrieval failed (%s)", type(e).__name__)
            return self._fallback_retrieve(query, top_k, category_filter)

    def _fallback_retrieve(
        self,
        query: str,
        top_k: int,
        category_filter: Optional[str] = None,
    ) -> List[Dict]:
        """Fallback keyword-based retrieval when vector store is unavailable."""
        documents = self.knowledge_base.get_all_documents()
        if category_filter:
            documents = [doc for doc in documents if doc["category"] == category_filter]

        query_words = set(re.findall(r"[a-z]{4,}", query.lower()))
        scored_docs = []

        for doc in documents:
            content_lower = doc["content"].lower()
            score = sum(1 for word in query_words if word in set(re.findall(r"[a-z]+", content_lower)))
            if score > 0:
                scored_docs.append((score, doc))

        logger.info("retrieval backend=keyword matched=%d", len(scored_docs))
        scored_docs.sort(key=lambda x: x[0], reverse=True)
        return [
            {
                "content": doc["content"],
                "id": doc["id"],
                "category": doc["category"],
                "source": doc["source"],
                "distance": None,
            }
            for _, doc in scored_docs[:top_k]
        ]

    def get_context_for_analysis(self, analysis_type: str, metrics: Dict) -> str:
        """Get relevant context for a specific type of analysis."""
        queries = {
            "communication": "speech structure vocabulary grammar clarity",
            "confidence": "energy pace delivery vocal modulation",
            "personality": "communication style transitions",
            "improvement": "practice review",
        }
        query = queries.get(analysis_type, "practice")
        if metrics.get("pause_ratio"):
            query += " pause"
        docs = self.retrieve(query, category_filter=analysis_type)
        if docs:
            context_parts = [f"**Expert Knowledge ({analysis_type.title()}):**\n"]
            for i, doc in enumerate(docs, 1):
                context_parts.append(f"{i}. {doc['content'].strip()}\n")
            return "\n".join(context_parts)

        return ""


_retriever_instance = None
_initialization_lock = Lock()


def get_retriever() -> RAGRetriever:
    """Get or create the RAG retriever instance."""
    global _retriever_instance
    with _initialization_lock:
        if _retriever_instance is None:
            _retriever_instance = RAGRetriever()
    return _retriever_instance
