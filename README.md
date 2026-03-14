# Gemini Health Consultant Chatbot API

This repository is the **final project** of **Hacktiv8 - Maju Bareng AI**.

A grounded health-education chatbot built with:
- Node.js + Express
- Gemini (`@google/genai`)
- Web grounding (Google Search)
- Safety guardrails (emergency/harmful-intent handling)
- Modern web UI with dark mode and in-chat scrolling

## Features
- Multilingual responses (follows user language)
- Source-aware answers with citation links
- Strict/balanced source policy mode via environment variable
- Emergency symptom and harmful-request guardrails
- Follow-up question suggestions

## Project Structure
- `index.js` - backend API + model orchestration + safety policy
- `public/` - frontend UI (`index.html`, `style.css`, `script.js`)
- `GUIDE.md` - setup, config, troubleshooting
- `CODEMAP.md` - architecture and code map
- `screenshots/` - project UI screenshots

## Quick Start
1. Install dependencies:
```bash
npm install
```
2. Configure env:
```bash
cp env-example .env
```
3. Set your key in `.env`:
```env
GEMINI_API_KEY=YOUR_KEY
STRICT_TRUSTED_SOURCES_ONLY=false
MODEL_MAX_OUTPUT_TOKENS=320
PORT=3000
```
4. Run:
```bash
node index.js
```
5. Open:
- `http://localhost:3000`

## API Example
`POST /api/chat`

```json
{
  "conversation": [
    { "role": "user", "text": "What are early signs of dengue?" }
  ]
}
```

## Screenshots
### Chat UI
![Chat UI 1](./screenshots/screenshot-1.png)

### Network/API Response
![Chat UI 2](./screenshots/screenshot-2.png)

## Notes
- Do not commit `.env`.
- If API key is exposed, rotate/revoke it immediately.
