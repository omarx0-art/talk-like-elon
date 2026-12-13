"""FastAPI service serving the quantized Talk Like Elon GGUF model on CPU."""

from contextlib import asynccontextmanager
from pathlib import Path
import threading
import time

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from huggingface_hub import hf_hub_download
from llama_cpp import Llama
from pydantic import BaseModel, Field, field_validator

from app.config import (
    BASE_MODEL,
    GGUF_FILENAME,
    HF_REPO_ID,
    N_CTX,
    QUANTIZATION,
    REPEAT_PENALTY,
    SYSTEM_PROMPT,
    TOP_P,
)


def _resolve_model_path() -> str:
    """Return local GGUF path if present, otherwise download from Hugging Face."""
    local_path = Path(GGUF_FILENAME)
    if local_path.is_file():
        return str(local_path)
    return hf_hub_download(repo_id=HF_REPO_ID, filename=GGUF_FILENAME)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the quantized GGUF model once at application startup."""
    model_path = _resolve_model_path()
    app.state.model = Llama(
        model_path=model_path,
        n_gpu_layers=0,
        n_ctx=N_CTX,
        verbose=False,
    )
    app.state.model_lock = threading.Lock()
    try:
        yield
    finally:
        app.state.model = None


app = FastAPI(
    title="Talk Like Elon API",
    description="CPU inference service for the fine-tuned Q4_K_M Llama-3.2-3B-Instruct model.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class HealthResponse(BaseModel):
    status: str
    model: str
    base_model: str
    quantization: str


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    max_new_tokens: int = Field(default=256, ge=1, le=512)
    temperature: float = Field(default=0.7, ge=0.0, le=1.5)
    seed: int | None = None

    @field_validator("question")
    @classmethod
    def question_must_not_be_blank(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("question must not be empty or whitespace only")
        return value


class ChatResponse(BaseModel):
    answer: str
    latency_ms: int


@app.get("/", include_in_schema=False)
def root() -> RedirectResponse:
    """Send browsers that open the service root to the interactive docs."""
    return RedirectResponse(url="/docs")


@app.get("/health")
def health() -> HealthResponse:
    """Report service health and active model metadata."""
    return HealthResponse(
        status="ok",
        model=HF_REPO_ID,
        base_model=BASE_MODEL,
        quantization=QUANTIZATION,
    )


@app.post("/chat")
def chat(request: Request, payload: ChatRequest) -> ChatResponse:
    """Generate a single-turn response in the style of Elon Musk."""
    model: Llama | None = getattr(request.app.state, "model", None)
    if model is None:
        raise HTTPException(status_code=503, detail="Model is not loaded yet.")

    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": payload.question.strip()},
    ]
    completion_kwargs: dict = {
        "messages": messages,
        "max_tokens": payload.max_new_tokens,
        "temperature": payload.temperature,
        "repeat_penalty": REPEAT_PENALTY,
        "top_p": TOP_P,
    }
    if payload.seed is not None:
        completion_kwargs["seed"] = payload.seed

    start = time.perf_counter()
    with request.app.state.model_lock:
        result = model.create_chat_completion(**completion_kwargs)
    latency_ms = int((time.perf_counter() - start) * 1000)

    answer = result["choices"][0]["message"]["content"].strip()
    return ChatResponse(answer=answer, latency_ms=latency_ms)
