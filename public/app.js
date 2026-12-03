// The browser only talks to our own server (/api/...).
// It never sees or sends the Anthropic API key.

const form = document.getElementById("form");
const draft = document.getElementById("draft");
const context = document.getElementById("context");
const count = document.getElementById("count");
const submit = document.getElementById("submit");
const errorBox = document.getElementById("error");
const result = document.getElementById("result");
const output = document.getElementById("output");
const outputCount = document.getElementById("output-count");
const edited = document.getElementById("edited");
const copy = document.getElementById("copy");
const undo = document.getElementById("undo");
const refineForm = document.getElementById("refine-form");
const instruction = document.getElementById("instruction");
const refineButton = document.getElementById("refine");

// Earlier versions of the output, so an AI change can be undone.
const history = [];
// The last text the AI produced, to tell whether the user has edited it since.
let lastGenerated = "";

draft.addEventListener("input", () => {
  count.textContent = draft.value.length;
});

output.addEventListener("input", updateEditorStatus);
// Text re-wraps when the window width changes, so the editor's height must follow.
window.addEventListener("resize", fitEditorToText);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = await callApi("/api/rewrite", {
    draft: draft.value,
    tone: form.elements.tone.value,
    context: context.value || undefined,
  }, submit, "Rewriting…");
  if (text === null) return;

  history.length = 0; // a fresh rewrite starts a new history
  result.hidden = false; // show first: a hidden textarea has no height to measure
  showOutput(text);
  output.focus();
});

const chips = [...document.querySelectorAll(".chip")];

// Chips are toggles: picking one only marks it. Nothing is sent until Apply.
for (const chip of chips) {
  chip.addEventListener("click", () => {
    chip.setAttribute("aria-pressed", chip.getAttribute("aria-pressed") === "true" ? "false" : "true");
    updateApplyButton();
  });
}
instruction.addEventListener("input", updateApplyButton);

refineForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const changes = chips.filter((c) => c.getAttribute("aria-pressed") === "true").map((c) => c.dataset.change);
  const note = instruction.value.trim();
  if (changes.length === 0 && !note) return;

  const before = output.value;
  const changed = await callApi("/api/refine", { text: before, changes, note }, refineButton, "Applying…");
  if (changed === null) return; // keep the selection so the user can retry

  history.push(before);
  showOutput(changed);
  for (const chip of chips) chip.setAttribute("aria-pressed", "false");
  instruction.value = "";
  updateApplyButton();
});

function updateApplyButton() {
  const anyPicked = chips.some((c) => c.getAttribute("aria-pressed") === "true");
  refineButton.disabled = !anyPicked && instruction.value.trim() === "";
}
updateApplyButton();

undo.addEventListener("click", () => {
  if (history.length === 0) return;
  output.value = history.pop();
  lastGenerated = output.value;
  updateEditorStatus();
});

copy.addEventListener("click", async () => {
  await navigator.clipboard.writeText(output.value);
  copy.textContent = "Copied";
  setTimeout(() => (copy.textContent = "Copy"), 1500);
});

function showOutput(text) {
  output.value = text; // a textarea's value is plain text, so model output is never parsed as HTML
  lastGenerated = text;
  updateEditorStatus();
}

function updateEditorStatus() {
  outputCount.textContent = output.value.length;
  edited.hidden = output.value === lastGenerated;
  undo.disabled = history.length === 0;
  fitEditorToText();
}

// Unfolds the editor to the full height of its text, so nothing is cut off.
function fitEditorToText() {
  if (result.hidden) return;
  output.style.height = "auto";
  const border = output.offsetHeight - output.clientHeight;
  output.style.height = `${output.scrollHeight + border}px`;
}

// Posts JSON to our server. Returns the rewritten text, or null after showing an error.
async function callApi(url, body, button, busyLabel) {
  errorBox.hidden = true;
  const label = button.textContent;
  setBusy(true, button, busyLabel);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Something went wrong.");
    return data.rewrite;
  } catch (err) {
    errorBox.textContent = err.message;
    errorBox.hidden = false;
    return null;
  } finally {
    setBusy(false, button, label);
  }
}

// Locks all AI buttons and the editor while a request runs, so nothing changes underneath it.
function setBusy(busy, button, label) {
  for (const el of document.querySelectorAll("button:not(.secondary)")) el.disabled = busy;
  output.readOnly = busy;
  button.textContent = label;
  undo.disabled = busy || history.length === 0;
  if (!busy) updateApplyButton();
}
