# Talk Like Elon

Fine-tune, quantize and deploy a small LLM that answers interview questions in the style of
Elon Musk. This repository contains the full project life cycle: data collection, QLoRA
fine-tuning, evaluation, 4-bit GGUF quantization, a FastAPI service and a web interface.

**Fine-tuned model (GGUF, Q4_K_M):** https://huggingface.co/n1ij7/talk-like-elon-llama-3.2-3b
**Base model:** `unsloth/Llama-3.2-3B-Instruct` (3B parameters)

## Repository structure

```
.
├── notebook.ipynb            # Unsloth QLoRA training, evaluation, quantization, upload (with outputs)
├── data_pipeline.ipynb       # Transcript collection, Q/A pair building, cleaning and split
├── report.pdf                # Final project report
├── report.tex                # LaTeX source of the report
├── requirements.txt          # Packages needed to run the service
├── data/
│   └── elon_qa.json          # 2,739 cleaned question-answer pairs (train/val/test)
├── app/
│   ├── main.py               # FastAPI service (GET /health, POST /chat)
│   └── config.py             # Hugging Face repo id, GGUF filename, system prompt
├── ui/                       # Dark-mode web interface (plain HTML/CSS/JS)
└── .devcontainer/
    └── devcontainer.json     # Codespaces setup: installs requirements, exposes port 8000
```

A one-click Windows demo (demo_codespace.bat) and a full Codespaces guide are in [DEMO.md](DEMO.md).

The model file is **not** part of this repository. The service downloads
`talk-like-elon-llama-3.2-3b.Q4_K_M.gguf` from Hugging Face on startup.

## Run the service in GitHub Codespaces

1. Open this repository in a Codespace (**Code → Codespaces → Create codespace on main**).
   The container installs `requirements.txt` automatically.
2. Start the API from the repository root:

   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

3. In the **Ports** tab, set port `8000` visibility to **Public** and copy the forwarded URL.
4. Interactive docs: `<public-url>/docs`.

## API

`GET /health`

```json
{
  "status": "ok",
  "model": "n1ij7/talk-like-elon-llama-3.2-3b",
  "base_model": "unsloth/Llama-3.2-3B-Instruct",
  "quantization": "Q4_K_M"
}
```

`POST /chat`

```json
{ "question": "What do you think about Mars?", "max_new_tokens": 128, "temperature": 0.0, "seed": 42 }
```

```json
{ "answer": "...", "latency_ms": 4200 }
```

Validation rules: `question` is required (1-2000 characters, not blank), `max_new_tokens` is
1-512 (default 256), `temperature` is 0.0-1.5 (default 0.7), `seed` is an optional integer.
Invalid requests return HTTP 422. Every request is answered independently (no chat history).

## Web interface

```bash
python -m http.server 3000 --directory ui
```

Then open `http://localhost:3000`. Set the API URL once at the top of `ui/app.js`
(`DEFAULT_API_URL`) or use the **Endpoint** field in the interface. See `ui/README.md`.

## Privacy and ethics

The model speaks in the first person as a real public figure. All answers are AI-generated
simulations, **not real quotes** from Elon Musk, and may be factually wrong. Do not use this
model for automated posting, financial advice or any public communication without human review.
See Section 9 of `report.pdf`.

## Team

- Omar Ashraf Hassan - 23010089
- Abdelrahman Abdelsalam - 23011664
- Osama Gamal Ragab - 23010046
- Shehab Ahmed Hammam - 23010042
- Sohayl Islam Anwer - 23012045
