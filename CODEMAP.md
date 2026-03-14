# Codemap - Gemini Health Consultant Chatbot

## Project Context
This repository is the **final project** of **Hacktiv8 - Maju Bareng AI**.

## 1) Repository Structure
- `index.js`
  - Main backend (Express + Gemini integration + safety policy).
- `public/index.html`
  - Chat UI structure.
- `public/style.css`
  - Styling, responsive layout, dark mode theme tokens.
- `public/script.js`
  - Frontend logic: submit chat, render markdown, render sources, suggestion chips, dark mode.
- `env-example`
  - Sample environment variables.

## 2) High-Level Architecture
1. User sends a message from the browser.
2. Frontend sends `POST /api/chat` with `conversation`.
3. Backend validates input.
4. Backend runs safety checks (emergency / harmful intent).
5. If safe, backend calls Gemini with Google Search grounding.
6. Backend extracts answer + sources + safety metadata.
7. Frontend renders answer + sources + disclaimer + next suggestions.

## 3) Backend Map (`index.js`)

### A) Configuration and Constants
- API key, model, timeout, output-token limit, input limits.
- Trusted-domain whitelist.
- System instruction for health-consultant behavior.
- Fallback suggestions, emergency patterns, dangerous-request patterns.

### B) Input Validation
Main functions:
- `validateConversation(conversation)`
  - Validates structure, roles, item length, and total text size.
- `normalizeConversation(conversation)`
  - Converts frontend payload to Gemini `contents` format.

### C) Source Processing
Main functions:
- `extractSources(geminiResponse)`
  - Pulls source candidates from grounding metadata.
- `isTrustedDomain(domain)`
  - Checks domain against whitelist.
- `extractSearchQueries(geminiResponse)`
  - Reads queries used by grounding.

### D) Safety Layer
Main functions:
- `detectEmergencyFlags(text)`
  - Detects emergency symptoms.
- `isDangerousRequest(text)`
  - Detects harmful request intent.

Key behavior:
- Emergency detected: bypass model, return emergency guidance + emergency sources.
- Harmful request detected: block request and return safe response.

### E) Model Output Parsing
Main functions:
- `parseModelJson(text)`
  - Parses valid JSON output.
- `extractAnswerFromJsonishText(text)`
  - Robust extraction from malformed/partial JSON output.
- `cleanupAnswerText(text)`
  - Removes JSON/code-block artifacts.
- `extractModelPayload(rawText, latestUserMessage)`
  - Produces normalized `answer`, `safety_flags`, and `next_suggestions`.

### F) Grounded Generation and Retry
Main functions:
- `generateGroundedResponse(contents)`
  - Calls Gemini with search grounding.
- `buildTrustedSearchPrompt(question)`
  - Retry prompt with `site:` constraints for trusted domains.

Flow:
1. Run normal grounded request.
2. If trusted sources are missing, retry with trusted-domain-focused prompt.
3. If still missing:
- use topic fallback (e.g., dengue), or
- return generic insufficient-evidence fallback.

### G) HTTP Handlers
- `app.post('/api/chat', ...)`
  - Main API entry point.
  - Orchestrates validation, safety, model call, source policy, and response shaping.
- `app.use(errorHandler)`
  - Handles invalid JSON and unexpected errors.

## 4) Frontend Map (`public/script.js`)

### A) UI Initialization
- Collects core DOM nodes (`form`, `input`, `chatBox`, `nextSuggestions`, `themeToggle`).
- Initializes client-side conversation state.

### B) Rendering
- `formatBotMessage(rawText)`
  - Lightweight markdown renderer (headings/lists/inline code/links).
- `buildBotHtml(payload)`
  - Composes final answer block with sources, disclaimer, and warning UI.
- `cleanupAnswerText(...)` + `extractAnswerFromJsonishText(...)`
  - Extra frontend protection against JSON artifact rendering.

### C) Request Layer
- `requestBotReply(signal)`
  - Sends request to `/api/chat`.
  - Normalizes backend response fields (`answer`, `sources`, `safetyFlags`, etc.).

### D) UX Layer
- `renderSuggestionChips(...)`
  - Renders quick prompts and next suggestions.
- `applyTheme(...)` + `initTheme()`
  - Dark mode toggle + localStorage persistence.

## 5) UI Map
- `public/index.html`
  - Header + dark mode toggle.
  - Main chat panel.
  - Next-suggestion section.
  - Side panel with quick prompts and safety note.
- `public/style.css`
  - Theme tokens (`:root` + `[data-theme="dark"]`).
  - Chat bubbles, source list, alert styles.
  - Responsive breakpoints.

## 6) Extension Points
- Add new topic fallbacks in `TOPIC_FALLBACK_SOURCES`.
- Expand trusted domains in `TRUSTED_DOMAINS`.
- Add new emergency or dangerous-request patterns.
- Add telemetry/logging for source quality monitoring.
- Add frontend toggle for strict vs balanced mode.

## 7) Frontend-Backend Contract
Frontend depends on these backend fields:
- `answer`
- `sources`
- `safetyFlags`
- `disclaimer`
- `nextSuggestions`

If backend response shape changes, update frontend `requestBotReply()` and `buildBotHtml()` accordingly.
