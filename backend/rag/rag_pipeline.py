from rag.retriever import get_retriever
from llm1.local_llm import get_llm
from llm1.prompt_templates import REPORT_PROMPT

# Import GuardrailsAI for report validation
try:
    from guardrails_config import validate_final_report

    GUARDRAILS_AVAILABLE = True
except ImportError:
    GUARDRAILS_AVAILABLE = False

    def validate_final_report(x):
        return x


def rag_enhanced_report(agent_outputs: dict) -> str:
    """
    Generate a RAG-enhanced report using retrieved knowledge.
    Uses the custom RAGRetriever API (not LangChain's invoke).
    """
    retriever = get_retriever()
    llm = get_llm()

    comm = agent_outputs.get("communication_analysis") or {}
    if not isinstance(comm, dict):
        comm = {}
    topic = "speech structure vocabulary"
    if comm.get("fluency_level") == "Low":
        topic = "filler reduction pause"
    elif comm.get("clarity_level") == "Low":
        topic = "concise grammar"
    rag_context = " ".join(d["content"] for d in retriever.retrieve(topic, top_k=2))

    # Build prompt using template
    prompt = REPORT_PROMPT.format(
        rag_context=rag_context if rag_context else "No specific recommendations available.",
        agent_outputs=agent_outputs,
    )

    report = llm.invoke(prompt)

    # Validate final report with guardrails
    validated_report = validate_final_report(report)

    return validated_report
