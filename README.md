# VOID

## Local development
    npm install && npm run dev
Without `VITE_WS_URL` the game runs solo, and the lobby offers a solo preview.

## Multiplayer server (Google Cloud Run)
    gcloud run deploy void-server --source server --allow-unauthenticated --max-instances 1 --timeout 3600
Keep `--max-instances 1`: rooms live in memory. Connections end after 60 minutes.

To test against a local server:

    (cd server && npm install && npm start)
    VITE_WS_URL=ws://localhost:8080 npm run dev

## GitHub Pages
1. Repository Settings > Pages > Source: **GitHub Actions**.
2. Settings > Secrets and variables > Actions > Variables: `VITE_WS_URL` = your Cloud Run URL with `wss://` instead of `https://`.
3. Push to `main`.
