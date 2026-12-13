# Running the project (GitHub Codespaces guide)

The service is designed to run inside **GitHub Codespaces**: GitHub gives you a Linux machine in
the cloud with Python and VS Code in the browser, and the 2.02 GB GGUF model is downloaded from
Hugging Face when the API starts. Nothing has to be installed on your own laptop.

## What happens when you open the repository in a Codespace

1. GitHub reads `.devcontainer/devcontainer.json`.
2. It starts the container from the image `mcr.microsoft.com/devcontainers/python:3.11-bookworm`.
3. `postCreateCommand` runs `pip install -r requirements.txt` (FastAPI, uvicorn, llama-cpp-python CPU wheel).
4. Port `8000` is registered and marked **public**, so the API gets a URL like
   `https://<codespace-name>-8000.app.github.dev`.

The container does not start the API for you - that is one command, by design:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

On the first start this command also downloads `talk-like-elon-llama-3.2-3b.Q4_K_M.gguf`
from Hugging Face (about 45 seconds in total on a 2-core Codespace). Later starts reuse the
cache and are ready in a few seconds.

## Three ways to run it

### 1. One click on Windows (recommended for the demo)

Double click **`demo_codespace.bat`**. It:

- finds (or creates) the Codespace for this repository,
- wakes it up if it is stopped,
- starts the API inside it with `scripts/start_api.sh` and waits until `/health` answers,
- makes port `8000` public,
- opens `.../docs` and the web interface pointed at the live URL.

`stop_codespace.bat` stops the machine afterwards so it stops using your free minutes.

Requirements: GitHub CLI (`gh`) installed and logged in once with `gh auth login`.

### 2. From the Codespaces terminal

Open the repository on GitHub, press **Code -> Codespaces -> Create codespace on main**, then in the
terminal:

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

Open the **Ports** tab, set port `8000` to **Public**, and use the forwarded URL.

### 3. The web interface

```bash
python -m http.server 3000 --directory ui
```

Then open `http://localhost:3000`. The API URL can be set in three ways: `DEFAULT_API_URL` at the top
of `ui/app.js`, the **Endpoint** panel in the interface, or the URL parameter
`index.html?api=https://<codespace-name>-8000.app.github.dev`.

## Useful commands

| What | Command |
| --- | --- |
| List your codespaces | `gh codespace list` |
| Open a shell inside | `gh codespace ssh -c <name>` |
| Start / stop | `gh codespace start -c <name>` / `gh codespace stop -c <name>` |
| Make a port public | `gh codespace ports visibility 8000:public -c <name>` |
| Check the API | `curl https://<name>-8000.app.github.dev/health` |
| API documentation | `https://<name>-8000.app.github.dev/docs` |

## Troubleshooting

- **`{"detail":"Not Found"}`** at the root URL: the API is running, but `/` has no route.
  It now redirects to `/docs`; use `/health` or `/chat` for the API itself.
- **401 Unauthorized on the port URL**: the API is not listening yet, or the port is private.
  Start the service, then run `gh codespace ports visibility 8000:public -c <name>`.
- **The first start is slow**: it downloads the 2.02 GB model from Hugging Face. Pre-download it with
  `hf_hub_download` or just wait; the cache makes later starts fast.
- **Codespace is stopped**: a stopped codespace resets port visibility to private, so make the port
  public again after starting it (`demo_codespace.bat` does that automatically).
- **Free minutes**: a 2-core codespace uses 2 core-hours per hour of runtime. Stop it when you are done.
