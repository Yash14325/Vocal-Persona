"""Short first-party coaching exercises. These are practice suggestions, not norms."""

_EXERCISES = {
    "communication": {
        "structure": "Speech structure and introduction. State one point, explain why it matters, then give a concrete example.",
        "grammar": "Grammar and clarity. Read one sentence aloud. Identify the subject and verb, then split long clauses at a natural pause.",
        "story": "Storytelling and interview communication. Describe the situation, your task, the action you took and its result. Avoid inventing results.",
        "concise": "Concise vocabulary. Replace a vague phrase with a concrete verb. Repeat the thought using fewer words.",
    },
    "confidence": {
        "delivery": "Vocal modulation and energy. Underline a key word, stress it gently and listen back. Keep microphone distance consistent.",
        "pace": "Speech rate and pace. Mark boundaries between thoughts and take a quiet breath. Compare two readings for intelligibility.",
    },
    "personality": {
        "style": "Describe communication style only in this sample. Quote the words used for transitions and consider a more direct alternative."
    },
    "improvement": {
        "review": "Public speaking practice. Pick a single change to test. Record a second take under similar conditions and review it alongside the first."
    },
    "jam": {
        "fillers": "Filler reduction. Pause silently before transitions. Repeat a sentence with a breath in place of each clear filler.",
        "time": "JAM time management. Reserve the final part for a short conclusion. Rehearse a shorter example if the timer runs out.",
        "structure": "JAM speech structure. State a point, give a reason, illustrate with an example and restate the point.",
        "conclusion": "Conclusion and summary. Return to the opening idea in a short closing line and make its implication explicit.",
        "presentation": "Camera presentation and framing. Place prompts near the lens if comfortable. Use natural movement and avoid forcing gestures.",
        "voice": "Vocal modulation and pace. Rehearse a paragraph with one stressed word per thought. Leave silence between ideas.",
    },
}
KNOWLEDGE_DOCUMENTS = [
    dict(
        id=f"{category}_{key}",
        category=category,
        content=content,
        source="Vocal Persona practice guide v2",
    )
    for category, rows in _EXERCISES.items()
    for key, content in rows.items()
]


class KnowledgeBase:
    """Manages the knowledge documents for RAG retrieval"""

    def __init__(self):
        self.documents = KNOWLEDGE_DOCUMENTS

    def get_all_documents(self):
        """Return all knowledge documents"""
        return self.documents

    def get_documents_by_category(self, category: str):
        """Filter documents by category"""
        return [doc for doc in self.documents if doc["category"] == category]

    def get_document_texts(self):
        """Return list of document contents for embedding"""
        return [doc["content"] for doc in self.documents]

    def get_document_metadatas(self):
        """Return metadata for each document"""
        return [
            {"id": doc["id"], "source": doc["source"], "category": doc["category"]}
            for doc in self.documents
        ]
