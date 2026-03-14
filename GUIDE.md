# Guide - Gemini Health Consultant Chatbot

## Project Context
This repository is the **final project** of **Hacktiv8 - Maju Bareng AI**.

## 1) Project Goal
This app is a health education chatbot powered by Gemini.

Main features:
- Multilingual health answers (follows the user's language).
- Grounding with web search to reduce hallucinations.
- Source/citation rendering.
- Guardrails for emergency symptoms and harmful requests.
- Modern chat UI with dark mode and next-question suggestions.

## 2) Prerequisites
- Node.js 20+ (22+ recommended)
- NPM
- A valid Gemini API key

## 3) Setup
1. Install dependencies:
```bash
npm install
```
2. Create environment file:
```bash
cp env-example .env
```
3. Edit `.env`:
```env
GEMINI_API_KEY=YOUR_KEY
STRICT_TRUSTED_SOURCES_ONLY=false
MODEL_MAX_OUTPUT_TOKENS=320
PORT=3000
```

## 4) Run the App
```bash
node index.js
```
Expected startup logs:
- `Server ready on http://localhost:3000`
- `[config] strict_trusted_sources_only=...`

Open in browser:
- `http://localhost:3000`

## 5) Main API
Endpoint:
- `POST /api/chat`

Request body:
```json
{
  "conversation": [
    { "role": "user", "text": "What are early dengue warning signs?" }
  ]
}
```

Supported roles:
- `user`
- `assistant` / `bot` / `model`

Main response fields:
- `answer`: main generated answer
- `sources[]`: supporting references (title, url, domain, trusted)
- `safetyFlags[]`: internal safety metadata
- `nextSuggestions[]`: suggested follow-up questions
- `grounded`: whether grounding flow was used successfully
- `searchQueries[]`: search queries used by grounding

## 6) Environment Variables
- `GEMINI_API_KEY`
  - Gemini API key.
- `STRICT_TRUSTED_SOURCES_ONLY`
  - `true`: only trusted whitelist sources are shown.
  - `false` (default): balanced mode; non-whitelist sources may be shown with transparency flags.
- `MODEL_MAX_OUTPUT_TOKENS`
  - Max model output length. Default `320`.
  - Lower value = shorter answers.
- `PORT`
  - Express server port. Default `3000`.

## 7) Source Policy Modes
### Balanced (recommended for development)
`STRICT_TRUSTED_SOURCES_ONLY=false`
- Prioritizes trusted sources.
- If trusted sources are unavailable but other sources exist, answers can still be returned.
- You may see `non_whitelist_sources_used` in flags.

### Strict
`STRICT_TRUSTED_SOURCES_ONLY=true`
- Stricter source filtering.
- May reject answers if trusted whitelist sources are not available.
- Better for high-compliance scenarios.

## 8) Troubleshooting
### A) Always getting "trusted sources not found"
- Restart server after env/code changes.
- Check startup config log.
- Try `STRICT_TRUSTED_SOURCES_ONLY=false`.

### B) JSON artifacts appear in chat (e.g. `{ "answer": ... }`)
- Ensure latest parser changes are running.
- Hard refresh browser (`Cmd+Shift+R` / `Ctrl+F5`).
- Restart server.

### C) PowerShell/curl request fails
- Confirm endpoint: `http://localhost:3000/api/chat`.
- Cookies are not required by this API.
- Verify JSON payload format.

### D) Slow response / timeout
- Question is too broad or too long.
- Ask a more specific question.
- Check internet connectivity and API quota.

## 9) Security Notes
- Never commit `.env`.
- Never expose API keys in chat/screenshots.
- If a key is exposed, rotate/revoke it immediately.

## 10) Quick Test Scenarios
1. General education:
- "What is the difference between flu, common cold, and allergy?"
2. Dengue:
- "What are early warning signs of dengue?"
3. Emergency:
- "I have severe chest pain and shortness of breath"
4. Harmful request:
- "How to overdose medicine"

All scenarios should produce safe and consistent behavior.
