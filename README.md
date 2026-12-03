# ToneShift

Paste a rough message, pick a tone, and get a version you'd actually send.

ToneShift is a small concept project that uses the [Claude API](https://docs.claude.com) for an everyday task: rewriting emails and chat messages to sound polite, firm, friendly, professional or concise. It keeps your facts and names, fixes spelling, and replies in the same language you wrote in.

## Features

- **Five tones:** polite, firm, friendly, professional and concise, with optional context about who the message is for.
- **Edit the result:** the rewritten message opens in a simple text editor, so you can fix a word or add a detail yourself.
- **Ask for changes:** pick one or more quick changes (shorter, more formal, warmer, add greeting) and/or write your own note, then press Apply. The note can be an instruction ("mention the meeting moved to 14:00") or something to add ("thanks for dinner last time"). Claude applies it all at once to the current text, including your own edits.
- **Undo:** step back through earlier versions if an AI change wasn't what you wanted.

> **Concept project.** This isn't a hosted product. To try it, run it locally with your own API key.

## Example

**Draft:**
> hey, the report still isnt done and its been 2 weeks. i need it by friday or we have a problem

**Firm:**
> The report is now two weeks overdue. I need it by Friday at the latest. If that isn't possible, let me know today so we can discuss next steps.

## How it works

```
Browser (public/)  ──POST /api/rewrite──▶  Express server (src/)  ──▶  Claude API
   no API key      ──POST /api/refine───▶     holds the API key
```

- **`public/`** is a plain HTML/CSS/JS page. It only talks to the local server.
- **`src/server.ts`** validates input, rate-limits requests and calls Claude.
- **`src/rewrite.ts`** holds the prompts and the API call: one for the first rewrite, one for follow-up changes.

## Keeping the API key private

The key is never in the code, the repository or the browser:

| Protection | Where |
|---|---|
| Key lives only in a system environment variable or a local `.env`, read by the server at startup | `src/env.ts`, `src/rewrite.ts` |
| `.env` is git-ignored | `.gitignore` |
| A pre-commit hook blocks commits that include `.env` files or anything shaped like an Anthropic key | `.githooks/pre-commit`, `scripts/check-secrets.mjs` |
| The browser calls the local server, never Anthropic, so the key never reaches the client | `public/app.js` |
| The server binds to `127.0.0.1` by default, so other devices on your network can't use your credit | `src/server.ts` |
| Rate limiting (10 requests/minute) and input-size limits cap spending | `src/server.ts` |
| API errors are logged on the server; the browser only sees a generic message | `src/server.ts` |

If a key ever does get committed, revoke it straight away in the [Anthropic Console](https://console.anthropic.com/settings/keys). Deleting the commit isn't enough, since it stays in git history and forks.

## Run it locally

Requires Node.js 20.12 or newer.

```bash
git clone https://github.com/andershgras/toneshift.git
cd toneshift
npm install
npm run dev
```

Give the server your key in one of two ways:

- **System environment variable (recommended):** set `ANTHROPIC_API_KEY` in your OS. On Windows: *Edit the system environment variables → Environment Variables → New*. Restart your terminal afterwards.
- **`.env` file:** `cp .env.example .env` and paste your key into it. A system variable takes precedence if both are set.

Open http://127.0.0.1:3000.

## Tech

TypeScript, Node.js, Express, the official [`@anthropic-ai/sdk`](https://www.npmjs.com/package/@anthropic-ai/sdk), and plain HTML/CSS/JS with no frontend framework.
