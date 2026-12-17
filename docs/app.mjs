import { cases, echoUpper, evaluate, sample, splitText } from "./recipes.mjs";

const byId = id => document.getElementById(id);
const tabs = [...document.querySelectorAll('[role="tab"]')];

function selectTab(active) {
  for (const tab of tabs) {
    const selected = tab === active;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    byId(tab.getAttribute("aria-controls")).hidden = !selected;
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", event => {
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (!Number.isInteger(next)) return;
    event.preventDefault();
    selectTab(tabs[next]);
    tabs[next].focus();
  });
});

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function makeCase({ prompt, terms }) {
  const row = byId("row-template").content.firstElementChild.cloneNode(true);
  row.querySelector(".prompt p").textContent = prompt;
  const field = row.querySelector("textarea");
  field.setAttribute("aria-label", "Response to “" + prompt + "”");
  const labels = terms.map(term => {
    const item = element("li", term);
    const state = element("span", "");
    state.className = "sr";
    item.append(state);
    return item;
  });
  row.querySelector(".terms").append(...labels);
  byId("cases").append(row);
  return { field, labels, result: row.querySelector(".result") };
}

const rows = cases.map(makeCase);

function scoreAnswers() {
  const rule = byId("rule").querySelector(":checked").value;
  const report = evaluate(rows.map(row => row.field.value), rule);
  report.rows.forEach(({ hits, pass }, index) => {
    const { labels, result } = rows[index];
    labels.forEach((item, termIndex) => {
      item.classList.toggle("matched", hits[termIndex]);
      item.querySelector(".sr").textContent = hits[termIndex] ? " matched" : " missing";
    });
    result.dataset.pass = String(pass);
    result.querySelector("span").textContent = pass ? "Pass" : "Fail";
    result.querySelector("path").setAttribute("d", pass
      ? "m5.5 10 3 3 6-6" : "m7 7 6 6m0-6-6 6");
  });
  const score = byId("score");
  score.dataset.perfect = String(report.passed === rows.length);
  const total = report.passed + "/" + rows.length + " passed";
  if (score.textContent !== total) score.textContent = total;
  byId("rule-help").textContent = rule === "any"
    ? "One match is enough to pass, just like in the Python example."
    : "Every term must appear, even when the phrases are alternatives.";
}

function resetEvaluation() {
  rows.forEach(({ field }, index) => { field.value = cases[index].response; });
  byId("rule").querySelector('[value="any"]').checked = true;
  scoreAnswers();
}

byId("cases").addEventListener("input", scoreAnswers);
byId("rule").addEventListener("change", scoreAnswers);
byId("shorten").addEventListener("click", () => {
  const field = rows[2].field;
  field.value = "pgvector";
  scoreAnswers();
  field.focus();
});

const size = byId("size");
const overlap = byId("overlap");
const source = byId("source");
let position = 0;

function drawRange(chunk, total, shared, index) {
  const track = element("div", "");
  const bar = element("div", "");
  const highlight = element("span", "");
  const length = chunk.end - chunk.start;
  bar.style.width = (length / total) * 100 + "%";
  bar.style.marginInlineStart = (chunk.start / total) * 100 + "%";
  highlight.style.width = (shared / length) * 100 + "%";
  track.append(bar);
  bar.append(highlight);
  byId("bars").append(track);

  const label = "Chunk " + (index + 1) + " · [" + chunk.start + ", " + chunk.end + ")";
  const article = element("article", "");
  const passage = element("p", "");
  const chars = Array.from(chunk.text);
  if (shared === 0) {
    passage.textContent = chunk.text;
  } else if (index === position) {
    passage.append(chars.slice(0, -shared).join(""), element("mark", chars.slice(-shared).join("")));
  } else {
    passage.append(element("mark", chars.slice(0, shared).join("")), chars.slice(shared).join(""));
  }
  article.append(element("h3", label), passage);
  byId("passages").append(article);
}

function showChunks() {
  const invalidSize = !size.validity.valid;
  const invalidOverlap = !overlap.validity.valid || overlap.valueAsNumber >= size.valueAsNumber;
  size.setAttribute("aria-invalid", String(invalidSize));
  overlap.setAttribute("aria-invalid", String(invalidOverlap));
  const error = byId("chunk-error");
  byId("comparison").hidden = true;
  if (invalidSize || invalidOverlap) {
    error.textContent = invalidSize
      ? "Enter a whole chunk size between 1 and 2,000."
      : "Use a whole overlap from 0 to " + (size.valueAsNumber - 1) + ".";
    return;
  }

  const split = splitText(source.value, size.valueAsNumber, overlap.valueAsNumber, position);
  if (!split.count) {
    error.textContent = "Add text to the source document below to see the chunks.";
    return;
  }
  error.textContent = "";
  byId("comparison").hidden = false;
  position = split.index;
  byId("prev").disabled = position === 0;
  byId("next").disabled = position + 2 >= split.count;
  const first = position + 1;
  const range = split.count > 1 ? "Chunks " + first + "–" + (first + 1) + " of " + split.count : "1 chunk";
  byId("stats").textContent = range + " · " + split.length + (split.length === 1 ? " character" : " characters");
  byId("shared").textContent = split.shared + (split.shared === 1 ? " shared character" : " shared characters");
  byId("bars").replaceChildren();
  byId("passages").replaceChildren();
  split.windows.forEach((chunk, offset) => drawRange(chunk, split.length, split.shared, position + offset));
}

function firstPair() {
  position = 0;
  showChunks();
}

function resetChunks() {
  source.value = sample;
  size.value = 400;
  overlap.value = 80;
  firstPair();
}

for (const field of [source, size, overlap]) field.addEventListener("input", firstPair);
byId("prev").addEventListener("click", () => { position -= 1; showChunks(); });
byId("next").addEventListener("click", () => { position += 1; showChunks(); });

const echo = byId("echo");
function runTool() {
  byId("input-json").textContent = JSON.stringify({ text: echo.value }, null, 2);
  const reply = byId("output-json");
  try {
    const output = echoUpper(echo.value);
    reply.textContent = JSON.stringify(output);
    byId("reply-heading").textContent = "Result text";
    echo.setAttribute("aria-invalid", "false");
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    reply.textContent = error.message;
    byId("reply-heading").textContent = "Validation error";
    echo.setAttribute("aria-invalid", "true");
  }
}

function resetTool() {
  echo.value = "Miami";
  runTool();
}

echo.addEventListener("input", runTool);
const resets = { grade: resetEvaluation, chunks: resetChunks, tool: resetTool };
byId("reset").addEventListener("click", () => {
  const current = tabs.find(tab => tab.getAttribute("aria-selected") === "true");
  resets[current.getAttribute("aria-controls")]();
  byId("announcement").textContent = current.textContent.trim() + " example restored.";
});

resetEvaluation();
resetChunks();
resetTool();
