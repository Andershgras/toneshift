import "./env.js"; // must come first
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";
import express from "express";
import rateLimit from "express-rate-limit";
import { isTone, rewrite, RewriteRefusedError } from "./rewrite.js";

if (!process.env.ANTHROPIC_API_KEY) {
  console.error(
    "Missing ANTHROPIC_API_KEY. Set it as a system environment variable, or copy .env.example to .env and add it there.",
  );
  process.exit(1);
}

const MAX_DRAFT_CHARS = 4000;
const MAX_CONTEXT_CHARS = 300;
const PORT = Number(process.env.PORT ?? 3000);
// Bind to localhost by default so the app (and your API credit) isn't reachable from your network.
const HOST = process.env.HOST ?? "127.0.0.1";

const here = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));
app.use(express.static(path.join(here, "..", "public")));

// Caps how many paid API calls one client can trigger.
const limiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests. Wait a minute and try again." },
});

app.post("/api/rewrite", limiter, async (req, res) => {
  const { draft, tone, context } = req.body ?? {};

  if (typeof draft !== "string" || draft.trim().length === 0) {
    return res.status(400).json({ error: "Write a message to rewrite." });
  }
  if (draft.length > MAX_DRAFT_CHARS) {
    return res.status(400).json({ error: `Keep the message under ${MAX_DRAFT_CHARS} characters.` });
  }
  if (!isTone(tone)) {
    return res.status(400).json({ error: "Pick a tone." });
  }
  if (context !== undefined && (typeof context !== "string" || context.length > MAX_CONTEXT_CHARS)) {
    return res.status(400).json({ error: `Keep the context under ${MAX_CONTEXT_CHARS} characters.` });
  }

  try {
    const result = await rewrite(draft.trim(), tone, context?.trim() || undefined);
    return res.json({ rewrite: result });
  } catch (error) {
    // Log details server-side only; the browser gets a generic message.
    if (error instanceof RewriteRefusedError) {
      return res.status(422).json({ error: "This message couldn't be rewritten." });
    }
    if (error instanceof Anthropic.RateLimitError) {
      return res.status(503).json({ error: "The AI service is busy. Try again shortly." });
    }
    if (error instanceof Anthropic.AuthenticationError) {
      console.error("Anthropic rejected the API key. Check ANTHROPIC_API_KEY in .env.");
      return res.status(500).json({ error: "The server isn't configured correctly." });
    }
    if (error instanceof Anthropic.APIError) {
      console.error(`Anthropic API error ${error.status}: ${error.message}`);
      return res.status(502).json({ error: "The AI service returned an error." });
    }
    console.error(error);
    return res.status(500).json({ error: "Something went wrong." });
  }
});

app.listen(PORT, HOST, () => {
  console.log(`ToneShift running at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`);
});
