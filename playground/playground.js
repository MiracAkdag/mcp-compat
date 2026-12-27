const baselineEl = document.getElementById("baseline");
const candidateEl = document.getElementById("candidate");
const compareBtn = document.getElementById("compare");
const loadBtn = document.getElementById("load-example");
const exampleEl = document.getElementById("example");
const statusEl = document.getElementById("status");
const summaryEl = document.getElementById("summary");
const findingsEl = document.getElementById("findings");

function setStatus(message, isError) {
  statusEl.textContent = message;
  statusEl.className = isError ? "error" : "";
}

function clearResult() {
  summaryEl.textContent = "";
  findingsEl.replaceChildren();
}

function count(findings, severity) {
  return findings.filter((finding) => finding.severity === severity).length;
}

function renderResult(payload) {
  const findings = payload.result.findings ?? [];
  const breaking = count(findings, "breaking");
  const review = count(findings, "review");
  const compatible = count(findings, "compatible");
  summaryEl.textContent = `${payload.result.baselineTools} baseline tools, ${payload.result.candidateTools} candidate tools — ${breaking} breaking, ${review} review, ${compatible} compatible — worst: ${payload.worst}`;

  const ordered = [...findings].sort((a, b) => rank(a.severity) - rank(b.severity));
  if (ordered.length === 0) {
    const item = document.createElement("li");
    item.textContent = "No differences.";
    findingsEl.append(item);
    return;
  }

  for (const finding of ordered) {
    const item = document.createElement("li");
    const severity = document.createElement("span");
    severity.className = `severity ${finding.severity}`;
    severity.textContent = finding.severity;

    const title = document.createElement("div");
    const tool = finding.tool ? ` ${finding.tool}` : "";
    title.append(severity, document.createTextNode(` ${finding.code}${tool}`));

    const path = document.createElement("span");
    path.className = "path";
    path.textContent = finding.path;

    const message = document.createElement("div");
    message.textContent = finding.message;

    item.append(title, path, message);
    if (finding.fix) {
      const fix = document.createElement("span");
      fix.className = "fix";
      fix.textContent = `fix: ${finding.fix}`;
      item.append(fix);
    }
    findingsEl.append(item);
  }
}

function rank(severity) {
  if (severity === "breaking") return 0;
  if (severity === "review") return 1;
  return 2;
}

async function fetchText(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${url}`);
  }
  return response.text();
}

async function loadExample() {
  setStatus("Loading example…", false);
  try {
    const candidateName = exampleEl.value === "compatible" ? "compatible" : "breaking";
    const [baseline, candidate] = await Promise.all([
      fetchText("/examples/baseline.json"),
      fetchText(`/examples/${candidateName}.json`),
    ]);
    baselineEl.value = baseline;
    candidateEl.value = candidate;
    clearResult();
    setStatus("Example loaded. Press Compare.", false);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
  }
}

async function compare() {
  clearResult();
  compareBtn.disabled = true;
  setStatus("Comparing…", false);
  try {
    const response = await fetch("/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseline: baselineEl.value,
        candidate: candidateEl.value,
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      throw new Error(payload.error || `Compare failed (${response.status})`);
    }
    renderResult(payload);
    setStatus("Compare finished.", false);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : String(error), true);
  } finally {
    compareBtn.disabled = false;
  }
}

compareBtn.addEventListener("click", compare);
loadBtn.addEventListener("click", loadExample);
loadExample();
