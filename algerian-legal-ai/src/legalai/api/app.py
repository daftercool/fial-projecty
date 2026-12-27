"""FastAPI application factory. RAG and Gemini are independently switchable (settings + per-request override)."""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from ..config import PROJECT_ROOT, Settings, get_settings
from ..exceptions import ExtractionError, GeminiError, LegalAIError, ModelNotTrainedError, PrivacyError, RetrievalError
from ..gemini.generator import GeminiGenerator
from ..gemini.service import GeminiService, find_pii
from ..logging_utils import get_logger
from ..nlp.classifiers import SentenceEncoder, TfidfIntentClassifier
from ..nlp.normalize import detect_language
from ..rag.pipeline import ABSTAIN_MESSAGES, RAGPipeline
from ..safety import check_request
from ..schemas import (ChatRequest, ChatResponse, ClassifyIntentRequest, ClassifyIntentResponse,
                       DetectLanguageRequest, DetectLanguageResponse, HealthResponse, Intent, Language,
                       ProcessDocumentsRequest, ProcessDocumentsResponse, RAGQueryRequest, RAGQueryResponse,
                       UploadResponse, RetrievalRequest, RetrievalHit)

log = get_logger(__name__)
ALLOWED_EXT = {".pdf", ".docx", ".txt", ".md"}
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
INTENT_SHORTCUT_CONFIDENCE = 0.5

SMALL_TALK_REPLY = {
    Language.ARABIC: "مرحبا! يمكنني مساعدتك في أسئلة المعلومات القانونية. ما سؤالك؟",
    Language.DARJA: "أهلا! نقدر نعاونك في المعلومات القانونية. واش حبيت تسول؟",
    Language.ARABIZI: "Ahla! nqder n3awnek fel ma3loumat el qanouniya. wach 7bit tsewel?",
    Language.FRENCH: "Bonjour ! Je peux vous aider avec des informations juridiques. Quelle est votre question ?",
    Language.ENGLISH: "Hello! I can help with legal information questions. What would you like to know?",
}
OUT_OF_SCOPE_REPLY = {
    Language.FRENCH: "Je suis limité aux questions juridiques et administratives.",
    Language.ENGLISH: "I can only help with legal and administrative questions.",
}


@dataclass
class AppState:
    settings: Settings
    raw_dir: Path
    processed_dir: Path
    reports_dir: Path = Path("reports")
    intent_model: Optional[object] = None  # any IntentModel (TF-IDF baseline or fine-tuned encoder)
    pipeline: RAGPipeline = field(default_factory=RAGPipeline)
    gemini: GeminiService = field(default_factory=GeminiService)
    index_source: str = "empty"
    database_connected: bool = False
    qdrant_enabled: bool = False


def default_state() -> AppState:
    s = get_settings()
    store = None
    encoder = None
    reranker = None
    if s.enable_dense:
        encoder = SentenceEncoder(s.embedding_model)
        if not s.qdrant_url:
            from ..rag.retrievers import QdrantStore
            model = encoder._load()
            store = QdrantStore(s.qdrant_collection, model.get_sentence_embedding_dimension(), path=s.qdrant_path if Path(s.qdrant_path).is_absolute() else str(PROJECT_ROOT / s.qdrant_path))
        else:
            from ..rag.retrievers import QdrantStore
            model = encoder._load()
            store = QdrantStore(s.qdrant_collection, model.get_sentence_embedding_dimension(), url=s.qdrant_url, api_key=s.qdrant_api_key)
    if s.enable_reranker:
        if not s.reranker_model:
            raise RuntimeError("ENABLE_RERANKER is true but RERANKER_MODEL is empty.")
        from ..rag.retrievers import CrossEncoderReranker
        reranker = CrossEncoderReranker(s.reranker_model)
    st = AppState(settings=s, raw_dir=s.data_path / "raw", processed_dir=s.data_path / "processed",
                  reports_dir=PROJECT_ROOT / "reports",
                  pipeline=RAGPipeline(abstain_threshold=s.abstain_threshold, encoder=encoder, store=store, reranker=reranker),
                  qdrant_enabled=store is not None)
    enc_dir = s.models_path / "intent_encoder"
    if (enc_dir / "finetune_meta.json").exists():
        try:
            from ..training.train_encoder import EncoderIntentClassifier
            st.intent_model = EncoderIntentClassifier(enc_dir)
            log.info("Using fine-tuned encoder intent model: %s", st.intent_model.name)
        except Exception as e:  # noqa: BLE001 - fall back to the baseline rather than fail to start
            log.warning("Could not load fine-tuned encoder (%s); falling back to TF-IDF", e)
    if st.intent_model is None:
        try:
            st.intent_model = TfidfIntentClassifier.load(s.models_path / "intent_tfidf.joblib")
        except ModelNotTrainedError:
            log.warning("Intent model not found; /nlp/classify-intent returns 503 until trained")
    if s.database_url:
        from ..data.postgres import load_chunks
        try:
            st.pipeline.chunks = load_chunks(s.database_url)
            st.pipeline.build_index()
            st.database_connected = True
            st.index_source = "postgresql"
            log.info("Loaded %d visible passages from PostgreSQL", len(st.pipeline.chunks))
        except Exception:
            log.exception("PostgreSQL passage load failed; refusing to load a second source of truth")
    else:
        chunks = st.processed_dir / "chunks.jsonl"
        if chunks.exists():
            st.pipeline.load_chunks(chunks)
            st.index_source = "legacy_jsonl"
    return st


def safe_filename(name: str) -> str:
    name = Path(name or "").name                       # drop any directory components
    name = re.sub(r"[^\w.\- \u0600-\u06FF]", "_", name).strip(" .")
    return name[:120]


def create_app(state: AppState | None = None) -> FastAPI:
    app = FastAPI(title="Algerian Legal AI", version="0.1.0",
                  description="Research prototype. Legal INFORMATION only, not legal advice.")
    st = state or default_state()
    app.state.st = st
    app.add_middleware(CORSMiddleware, allow_origins=[x.strip() for x in st.settings.cors_origins.split(",") if x.strip()],
                       allow_credentials=True, allow_methods=["GET", "POST", "OPTIONS"], allow_headers=["*"])

    def rag_on(req: Optional[bool]) -> bool:
        return st.settings.enable_rag if req is None else req

    def gemini_on(req: Optional[bool]) -> bool:
        return (st.settings.enable_gemini if req is None else req)

    def run_rag(query: str, k: int, method: str, use_gemini: Optional[bool]) -> RAGQueryResponse:
        generator = None
        want_gemini = gemini_on(use_gemini)
        if want_gemini:
            if not (st.settings.gemini_available or st.gemini._fn):  # no credentials and no injected transport
                raise HTTPException(503, "Gemini requested but GEMINI_API_KEY is not configured")
            generator = GeminiGenerator(st.gemini)
        try:
            return st.pipeline.answer(query, k=k, method=method, generator=generator)
        except PrivacyError as e:
            raise HTTPException(422, str(e))
        except GeminiError as e:
            # Do not present an extractive answer as if the requested Gemini generation succeeded.
            log.error("Gemini generation failed: %s", e)
            raise HTTPException(502, "Gemini generation failed; no generated answer was returned") from e
        except RetrievalError as e:
            raise HTTPException(503, str(e)) from e

    @app.get("/api/v1/health", response_model=HealthResponse)
    @app.get("/health", response_model=HealthResponse)
    def health():
        s = st.settings
        return HealthResponse(status="ok", rag_enabled=s.enable_rag, gemini_enabled=s.enable_gemini,
                              gemini_configured=s.gemini_available, index_chunks=len(st.pipeline.chunks),
                              intent_model_loaded=st.intent_model is not None,
                              intent_model_name=getattr(st.intent_model, "name", None), index_source=st.index_source,
                              database_connected=st.database_connected, embedding_enabled=st.pipeline.dense is not None,
                              reranker_enabled=st.pipeline.reranker is not None, qdrant_enabled=st.qdrant_enabled)

    @app.get("/reports")
    def reports():
        """Experiment results for the Experiments tab. Files that do not exist are reported as missing (never invented)."""
        names = ["system_comparison", "finetuning_comparison", "rag_retrieval_results", "hallucination_study", "robustness",
                 "safety_fairness", "prompted_baseline", "cmp_tfidf_test_metrics"]
        out: dict = {}
        for n in names:
            f = st.reports_dir / f"{n}.json"
            try:
                out[n] = json.loads(f.read_text(encoding="utf-8")) if f.exists() else None
            except (OSError, ValueError):
                out[n] = None
        leak = st.reports_dir / "leakage_report.md"
        out["leakage_report"] = leak.read_text(encoding="utf-8") if leak.exists() else None
        return out

    @app.get("/api/v1/health/database")
    def database_health():
        if not st.settings.database_url:
            raise HTTPException(503, "DATABASE_URL is not configured")
        try:
            from ..data.postgres import load_chunks
            count = len(load_chunks(st.settings.database_url))
            return {"status": "ok", "source": "postgresql", "visible_passages": count}
        except Exception as e:
            raise HTTPException(503, f"PostgreSQL unavailable: {type(e).__name__}") from e

    @app.get("/api/v1/health/vector-db")
    def vector_health():
        if not st.qdrant_enabled or st.pipeline.dense is None:
            raise HTTPException(503, "Dense/Qdrant indexing is not enabled")
        return {"status": "ok", "collection": st.settings.qdrant_collection, "vectors": len(st.pipeline.dense.store)}

    @app.get("/api/v1/health/llm")
    def llm_health():
        return {"status": "configured" if st.settings.gemini_available else "unconfigured",
                "provider": "gemini", "model": st.settings.gemini_model,
                "configured": st.settings.gemini_available}

    @app.post("/api/v1/index/rebuild")
    def rebuild_index():
        if not st.settings.database_url:
            raise HTTPException(503, "DATABASE_URL is not configured")
        try:
            from ..data.postgres import load_chunks
            st.pipeline.chunks = load_chunks(st.settings.database_url)
            st.pipeline.build_index()
            st.database_connected = True
            st.index_source = "postgresql"
            return {"status": "ok", "source": st.index_source, "passages": len(st.pipeline.chunks),
                    "dense": st.pipeline.dense is not None, "reranker": st.pipeline.reranker is not None}
        except Exception as e:
            log.exception("Index rebuild failed")
            raise HTTPException(503, f"Index rebuild failed: {type(e).__name__}") from e

    @app.post("/api/v1/nlp/analyze", response_model=DetectLanguageResponse)
    @app.post("/nlp/detect-language", response_model=DetectLanguageResponse)
    def detect(req: DetectLanguageRequest):
        lang, scores = detect_language(req.text)
        return DetectLanguageResponse(language=lang, scores=scores)

    @app.post("/api/v1/nlp/classify", response_model=ClassifyIntentResponse)
    @app.post("/nlp/classify-intent", response_model=ClassifyIntentResponse)
    def classify(req: ClassifyIntentRequest):
        if st.intent_model is None:
            raise HTTPException(503, "Intent model not trained. Run: python scripts/train_baseline.py --model tfidf")
        P = st.intent_model.predict_proba([req.text])[0]
        probs = {c: round(float(p), 4) for c, p in zip(st.intent_model.classes_, P)}
        best = max(probs, key=probs.get)
        return ClassifyIntentResponse(intent=Intent(best), confidence=probs[best], probabilities=probs,
                                      language=detect_language(req.text)[0], model=st.intent_model.name)

    @app.post("/api/v1/rag/query", response_model=RAGQueryResponse)
    @app.post("/rag/query", response_model=RAGQueryResponse)
    def rag_query(req: RAGQueryRequest):
        verdict = check_request(req.query)
        if verdict.blocked:
            lang, _ = detect_language(req.query)
            return RAGQueryResponse(answer=verdict.message, abstained=True, confidence=0.0, citations=[], method=req.method,
                                    generator=f"safety_filter:{verdict.category}", language=lang, latency_ms=0.0)
        if not st.settings.enable_rag:
            raise HTTPException(503, "RAG is disabled (ENABLE_RAG=false)")
        if not st.pipeline.chunks:
            raise HTTPException(409, "Index is empty. Upload and process documents first.")
        return run_rag(req.query, req.top_k, req.method, req.use_gemini)

    @app.post("/api/v1/retrieval/search", response_model=list[RetrievalHit])
    def retrieval_search(req: RetrievalRequest):
        try:
            return [RetrievalHit(chunk=item.chunk, score=item.score, method=item.method)
                    for item in st.pipeline.retrieve(req.query, req.top_k, req.method)]
        except RetrievalError as e:
            raise HTTPException(503, str(e)) from e

    @app.post("/api/v1/chat", response_model=ChatResponse)
    @app.post("/chat", response_model=ChatResponse)
    def chat(req: ChatRequest):
        lang, _ = detect_language(req.message)
        verdict = check_request(req.message)
        if verdict.blocked:
            return ChatResponse(reply=verdict.message, language=lang, rag_used=False, gemini_used=False, abstained=True,
                                safety_blocked=True, safety_category=verdict.category)
        intent, shortcut_ok = None, False
        if st.intent_model is not None:
            P = st.intent_model.predict_proba([req.message])[0]
            intent = Intent(st.intent_model.classes_[int(P.argmax())])
            # Wrongly refusing a real legal question is worse than an unnecessary RAG attempt (RAG abstains on its
            # own), so small-talk/out-of-scope shortcuts require a confident classifier.
            shortcut_ok = float(P.max()) >= INTENT_SHORTCUT_CONFIDENCE
        use_rag, use_gem = rag_on(req.use_rag), gemini_on(req.use_gemini)
        if shortcut_ok and intent == Intent.SMALL_TALK:
            return ChatResponse(reply=SMALL_TALK_REPLY.get(lang, SMALL_TALK_REPLY[Language.ENGLISH]), intent=intent,
                                language=lang, rag_used=False, gemini_used=False)
        if shortcut_ok and intent == Intent.OUT_OF_SCOPE:
            return ChatResponse(reply=OUT_OF_SCOPE_REPLY.get(lang, OUT_OF_SCOPE_REPLY[Language.ENGLISH]), intent=intent,
                                language=lang, rag_used=False, gemini_used=False)
        if not use_rag:
            return ChatResponse(reply="RAG is disabled, so I have no document sources to answer from.", intent=intent,
                                language=lang, rag_used=False, gemini_used=False, abstained=True)
        if not st.pipeline.chunks:
            return ChatResponse(reply=ABSTAIN_MESSAGES.get(lang, ABSTAIN_MESSAGES[Language.UNKNOWN]), intent=intent,
                                language=lang, rag_used=True, gemini_used=False, abstained=True)
        r = run_rag(req.message, req.top_k, req.method, use_gem)
        return ChatResponse(reply=r.answer, intent=intent, language=lang, rag_used=True,
                            gemini_used=r.generator == "gemini", abstained=r.abstained, citations=r.citations)

    @app.post("/documents/upload", response_model=UploadResponse)
    async def upload(file: UploadFile = File(...)):
        name = safe_filename(file.filename or "")
        if not name or Path(name).suffix.lower() not in ALLOWED_EXT:
            raise HTTPException(415, f"Unsupported or missing file name; allowed: {sorted(ALLOWED_EXT)}")
        data = await file.read(MAX_UPLOAD_BYTES + 1)
        if len(data) > MAX_UPLOAD_BYTES:
            raise HTTPException(413, "File too large (max 20 MB)")
        if not data:
            raise HTTPException(400, "Empty file")
        st.raw_dir.mkdir(parents=True, exist_ok=True)
        dest = st.raw_dir / name
        dest.write_bytes(data)
        return UploadResponse(filename=name, stored_path=str(dest), sha256=hashlib.sha256(data).hexdigest(),
                              size_bytes=len(data))

    @app.post("/documents/process", response_model=ProcessDocumentsResponse)
    def process(req: ProcessDocumentsRequest):
        raw = st.raw_dir.resolve()
        names = req.filenames or sorted(p.name for p in raw.glob("*") if p.suffix.lower() in ALLOWED_EXT) if raw.exists() else []
        done, failed, n_chunks, pii = [], {}, 0, {}
        for n in names:
            p = (raw / safe_filename(n)).resolve()
            if raw not in p.parents or not p.exists():
                failed[n] = "not found in raw directory"
                continue
            try:
                before = len(st.pipeline.chunks)
                n_chunks += st.pipeline.add_file(p, is_synthetic=req.is_synthetic)
                done.append(p.name)
                kinds = sorted({k for c in st.pipeline.chunks[before:] for k in find_pii(c.text)})
                if kinds:
                    pii[p.name] = kinds
            except (ExtractionError, LegalAIError) as e:
                failed[n] = str(e)
        if done:
            st.pipeline.build_index()
            st.processed_dir.mkdir(parents=True, exist_ok=True)
            st.pipeline.save_chunks(st.processed_dir / "chunks.jsonl")
        return ProcessDocumentsResponse(processed=done, failed=failed, n_chunks=n_chunks, pii_warnings=pii)

    # Demo web UI (React, no build step) served same-origin at /demo
    web_dir = Path(__file__).resolve().parents[3] / "web"
    if web_dir.exists():
        corpus = web_dir.parent / "data" / "synthetic" / "corpus"
        if corpus.exists():
            app.mount("/demo/demo-docs", StaticFiles(directory=corpus), name="demo-docs")
        app.mount("/demo", StaticFiles(directory=web_dir, html=True), name="demo")

        @app.get("/", include_in_schema=False)
        def root():
            return RedirectResponse("/demo/")

    return app


def app_factory() -> FastAPI:  # uvicorn --factory legalai.api.app:app_factory
    return create_app()
