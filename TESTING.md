# Desi Bolo MVP Test Checklist

Run the app first:

```bash
npm run dev -- --port 3001
```

Open: http://localhost:3001

For live AI responses, add `OPENAI_API_KEY` to `.env.local` and restart the dev server.

---

## 1. Translation

- [ ] Homepage loads at `/`
- [ ] Type: `How do you say money in Spanish?`
- [ ] Click **Send**
- [ ] Loading shows `Translating...`
- [ ] Response shows **Translation** with detected language
- [ ] **Copy** and **Listen** buttons appear on success

**Manual test prompt:**
`Lasan nu English ch ki kehnde?`

Expected intent: translation → English

---

## 2. Email Writer

- [ ] Type: `Broker nu professional email likh: truck breakdown ho gya.`
- [ ] Click **Send**
- [ ] Loading shows `Writing email...`
- [ ] Response shows **Subject** and **Body**
- [ ] **Copy Subject** and **Copy Body** buttons work

**Manual test prompt:**
`Broker nu professional email likh: truck breakdown ho gya.`

Expected intent: email

---

## 3. Voice Translation

- [ ] Click microphone button
- [ ] Loading shows `Listening...`
- [ ] Spoken words appear in the input (interim + final)
- [ ] After speech ends, loading shows `Translating voice...`
- [ ] Response shows **Transcription** and **Translation**
- [ ] **Listen** plays translated text

Fallback: if speech recognition is unsupported, an error message appears and user can type instead.

---

## 4. Live Translation (Beta)

- [ ] Click **Live Translation (Beta)** shortcut
- [ ] Type: `Person A says: I need to park my truck here.`
- [ ] Click **Send**
- [ ] Loading shows `Translating conversation...`
- [ ] Response appears in conversation history

---

## 5. Copy Button

- [ ] Send any successful AI response (requires API key)
- [ ] Click **Copy**
- [ ] Button changes to `Copied`
- [ ] Pasted text matches response content

For email responses, also test **Copy Subject** and **Copy Body**.

---

## 6. Listen Button

- [ ] Send any translation or voice response
- [ ] Click **Listen**
- [ ] Browser reads the response aloud

---

## 7. Error States

- [ ] Without API key, send any message
- [ ] Error bubble appears in conversation
- [ ] Message: `OpenAI API key is not configured...`
- [ ] No Copy / Listen / Save buttons on error bubbles
- [ ] UI remains usable after error

---

## 8. API Key Missing State

- [ ] Remove or omit `OPENAI_API_KEY` from `.env.local`
- [ ] Restart dev server
- [ ] Open homepage
- [ ] **Setup required** card is visible
- [ ] `GET /api/ai` returns `{ "configured": false }`
- [ ] `POST /api/ai` returns HTTP 503 with `missing_api_key`

---

## Manual Regression Prompts

| Prompt | Expected intent | Expected loading label |
| --- | --- | --- |
| `Lasan nu English ch ki kehnde?` | translate | Translating... |
| `How do you say money in Spanish?` | translate | Translating... |
| `Broker nu professional email likh: truck breakdown ho gya.` | email | Writing email... |

---

## Latest Test Results

**Date:** 2026-07-04 (re-verified)

| Test | Result | Notes |
| --- | --- | --- |
| Homepage loads | PASS | HTTP 200 at `http://localhost:3001` |
| Setup required card | PASS | Visible when API key missing |
| `Lasan nu English ch ki kehnde?` | PASS | Intent: translate → English; `Translating...` → API key error |
| `How do you say money in Spanish?` | PASS | Intent: translate → Spanish; `Translating...` → API key error |
| `Broker nu professional email likh...` | PASS | Intent: email; `Writing email...` → API key error |
| Error state UI | PASS | Error bubble, no Copy / Listen / Save buttons |
| API missing GET | PASS | `{"configured":false,"model":"gpt-4.1-mini"}` |
| API missing POST | PASS | HTTP 503, `missing_api_key` |
| Lint + production build | PASS | Run with dev server stopped; clear `.next` if build conflicts |
| Live AI responses | BLOCKED | No `OPENAI_API_KEY` in `.env.local` |

### Dev server note

If API routes return `Internal Server Error`, stop the dev server, run `rm -rf .next`, and restart:

```bash
lsof -ti:3001 | xargs kill -9
rm -rf .next
npm run dev -- --port 3001
```

Do not run `npm run build` while the dev server is active — it corrupts the `.next` cache.

---

## Quick API Checks

```bash
curl http://localhost:3001/api/ai

curl -X POST http://localhost:3001/api/ai \
  -H "Content-Type: application/json" \
  -d '{"action":"auto","input":"How do you say money in Spanish?"}'
```
