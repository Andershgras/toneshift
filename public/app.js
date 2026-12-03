// The browser only talks to our own server (/api/rewrite).
// It never sees or sends the Anthropic API key.

const form = document.getElementById("form");
const draft = document.getElementById("draft");
const context = document.getElementById("context");
const count = document.getElementById("count");
const submit = document.getElementById("submit");
const errorBox = document.getElementById("error");
const result = document.getElementById("result");
const output = document.getElementById("output");
const copy = document.getElementById("copy");

draft.addEventListener("input", () => {
  count.textContent = draft.value.length;
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorBox.hidden = true;
  submit.disabled = true;
  submit.textContent = "Rewriting…";

  try {
    const response = await fetch("/api/rewrite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        draft: draft.value,
        tone: form.elements.tone.value,
        context: context.value || undefined,
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went wrong.");

    output.textContent = data.rewrite; // textContent, so model output is never parsed as HTML
    result.hidden = false;
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
  } finally {
    submit.disabled = false;
    submit.textContent = "Rewrite";
  }
});

copy.addEventListener("click", async () => {
  await navigator.clipboard.writeText(output.textContent);
  copy.textContent = "Copied";
  setTimeout(() => (copy.textContent = "Copy"), 1500);
});
