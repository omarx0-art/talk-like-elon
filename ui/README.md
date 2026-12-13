# Talk Like Elon - Web UI

## How to Run

1. Start the FastAPI backend from the repository root:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```
   In GitHub Codespaces, set port `8000` visibility to **Public** in the **Ports** tab and copy its URL.

2. Set the API URL in one place:
   - Edit `DEFAULT_API_URL` at the top of `ui/app.js`, **or**
   - Click **Endpoint** in the top-right corner of the UI and paste the URL.

3. Serve the `ui/` folder (or open `ui/index.html` directly in a browser):
   ```bash
   python -m http.server 3000 --directory ui
   ```
   Then open `http://localhost:3000`.
