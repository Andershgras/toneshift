// Blocks a commit if a staged file is a .env file or contains something that looks like an Anthropic API key.
// Runs automatically as a git pre-commit hook (see .githooks/pre-commit), or manually: npm run check-secrets
import { execSync } from "node:child_process";

const KEY_PATTERN = /sk-ant-[A-Za-z0-9_-]{20,}/;

const staged = execSync("git diff --cached --name-only --diff-filter=ACM", { encoding: "utf8" })
  .split("\n")
  .filter(Boolean);

const problems = [];

for (const file of staged) {
  const name = file.split("/").pop();
  if (name === ".env" || (name.startsWith(".env.") && name !== ".env.example")) {
    problems.push(`${file}: env files must not be committed`);
    continue;
  }
  let content;
  try {
    content = execSync(`git show ":${file}"`, { encoding: "utf8", maxBuffer: 10 * 1024 * 1024 });
  } catch {
    continue; // binary or unreadable
  }
  if (KEY_PATTERN.test(content)) {
    problems.push(`${file}: contains what looks like an Anthropic API key`);
  }
}

if (problems.length > 0) {
  console.error("Commit blocked, possible secret found:\n  " + problems.join("\n  "));
  console.error("Remove it from the staged files (git restore --staged <file>) and try again.");
  process.exit(1);
}
