"""Configuration for the Talk Like Elon FastAPI service."""

HF_REPO_ID = "n1ij7/talk-like-elon-llama-3.2-3b"
GGUF_FILENAME = "talk-like-elon-llama-3.2-3b.Q4_K_M.gguf"
SYSTEM_PROMPT = "Answer directly and naturally, using concise first-person language."

BASE_MODEL = "unsloth/Llama-3.2-3B-Instruct"
QUANTIZATION = "Q4_K_M"
N_CTX = 2048

# A 3B model can fall into repetition loops with plain greedy decoding, so a light
# repetition penalty and nucleus sampling are applied to every request.
REPEAT_PENALTY = 1.3
TOP_P = 0.9
