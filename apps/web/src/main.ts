import { formatBytes } from "pkglens";
import type { PackageAnalysis, PackageSignal } from "pkglens";
import "./styles.css";

const form = requireElement<HTMLFormElement>("[data-package-form]");
const input = requireElement<HTMLInputElement>("#package-input");
const report = requireElement<HTMLElement>("[data-report]");
const idle = requireElement<HTMLElement>("[data-report-idle]");
const loading = requireElement<HTMLElement>("[data-report-loading]");
const result = requireElement<HTMLElement>("[data-report-result]");
const error = requireElement<HTMLElement>("[data-report-error]");
const loadingCopy = requireElement<HTMLElement>("[data-loading-copy]");
const apiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");

const stages = [
  "Resolving package version…",
  "Reading lifecycle scripts…",
  "Checking native indicators…",
  "Looking for provenance…",
];

form.addEventListener("submit", (event) => {
  event.preventDefault();
  void runAnalysis(input.value);
});

for (const button of document.querySelectorAll<HTMLButtonElement>("[data-example]")) {
  button.addEventListener("click", () => {
    input.value = button.dataset.example ?? "vite";
    void runAnalysis(input.value);
  });
}

requireElement<HTMLButtonElement>("[data-copy-command]").addEventListener("click", async (event) => {
  await navigator.clipboard.writeText("npx pkglens esbuild@latest");
  const button = event.currentTarget as HTMLButtonElement;
  button.textContent = "Copied";
  window.setTimeout(() => { button.textContent = "Copy"; }, 1_500);
});

requireElement<HTMLButtonElement>("[data-copy-report]").addEventListener("click", async (event) => {
  await navigator.clipboard.writeText(window.location.href);
  const button = event.currentTarget as HTMLButtonElement;
  button.textContent = "URL copied";
  window.setTimeout(() => { button.textContent = "Copy report URL"; }, 1_500);
});

const initialQuery = new URL(window.location.href).searchParams.get("q");
if (initialQuery) {
  input.value = initialQuery;
  void runAnalysis(initialQuery);
}

async function runAnalysis(packageSpec: string): Promise<void> {
  const query = packageSpec.trim();
  if (!query) return;
  setView("loading");
  report.scrollIntoView({ behavior: "smooth", block: "center" });
  let stageIndex = 0;
  loadingCopy.textContent = stages[stageIndex] ?? "Resolving package version…";
  const timer = window.setInterval(() => {
    stageIndex = Math.min(stageIndex + 1, stages.length - 1);
    loadingCopy.textContent = stages[stageIndex] ?? stages[stages.length - 1] ?? "Inspecting…";
  }, 650);

  try {
    const analysis = await fetchAnalysis(query);
    window.clearInterval(timer);
    const url = new URL(window.location.href);
    url.searchParams.set("q", `${analysis.packageName}@${analysis.version}`);
    window.history.replaceState({}, "", url);
    renderAnalysis(analysis);
    setView("result");
  } catch (caught) {
    window.clearInterval(timer);
    requireElement<HTMLElement>("[data-error-copy]").textContent = caught instanceof Error ? caught.message : String(caught);
    setView("error");
  }
}

async function fetchAnalysis(packageSpec: string): Promise<PackageAnalysis> {
  if (!apiUrl) throw new Error("The analysis API is not configured yet.");
  const response = await fetch(`${apiUrl}/v1/analyze?package=${encodeURIComponent(packageSpec)}`, {
    headers: { Accept: "application/json" },
  });
  const payload = await response.json() as PackageAnalysis | { error?: string };
  if (!response.ok) throw new Error("error" in payload && payload.error ? payload.error : `Analysis failed (${response.status}).`);
  return payload as PackageAnalysis;
}

function renderAnalysis(analysis: PackageAnalysis): void {
  requireElement<HTMLElement>("[data-package-name]").textContent = analysis.packageName;
  requireElement<HTMLElement>("[data-package-version]").textContent = `@${analysis.version}`;
  requireElement<HTMLElement>("[data-package-description]").textContent = analysis.description ?? "No package description provided.";
  requireElement<HTMLElement>("[data-risk-score]").textContent = String(analysis.riskScore);
  requireElement<HTMLElement>("[data-risk-label]").textContent = `${analysis.riskLevel.toUpperCase()} RISK`;
  const dial = requireElement<HTMLElement>("[data-risk-dial]");
  dial.dataset.level = analysis.riskLevel;
  dial.style.setProperty("--score", String(analysis.riskScore));

  requireElement<HTMLElement>("[data-metric-deps]").textContent = String(analysis.metrics.directDependencies + analysis.metrics.optionalDependencies);
  requireElement<HTMLElement>("[data-metric-scripts]").textContent = String(analysis.metrics.installScripts);
  requireElement<HTMLElement>("[data-metric-size]").textContent = analysis.metrics.unpackedSize === null ? "—" : formatBytes(analysis.metrics.unpackedSize);
  requireElement<HTMLElement>("[data-metric-files]").textContent = analysis.metrics.fileCount?.toLocaleString() ?? "—";

  const signalList = requireElement<HTMLElement>("[data-signal-list]");
  signalList.replaceChildren(...analysis.signals.map(createSignal));

  const npmLink = requireElement<HTMLAnchorElement>("[data-npm-link]");
  npmLink.href = analysis.links.npm;
  const provenanceLink = requireElement<HTMLAnchorElement>("[data-provenance-link]");
  if (analysis.links.attestations) {
    provenanceLink.href = analysis.links.attestations;
    provenanceLink.hidden = false;
  } else {
    provenanceLink.hidden = true;
    provenanceLink.removeAttribute("href");
  }
}

function createSignal(signal: PackageSignal): HTMLElement {
  const row = document.createElement("article");
  row.className = "signal";
  row.dataset.severity = signal.severity;

  const marker = document.createElement("span");
  marker.className = "signal-marker";
  marker.textContent = signal.severity === "safe" ? "✓" : signal.severity === "danger" ? "×" : signal.severity === "warning" ? "!" : "·";

  const copy = document.createElement("div");
  const title = document.createElement("h4");
  title.textContent = signal.label;
  const summary = document.createElement("p");
  summary.textContent = signal.summary;
  copy.append(title, summary);

  if (signal.evidence?.length) {
    const details = document.createElement("details");
    const toggle = document.createElement("summary");
    toggle.textContent = "Evidence";
    const list = document.createElement("ul");
    for (const item of signal.evidence) {
      const entry = document.createElement("li");
      entry.textContent = item;
      list.append(entry);
    }
    details.append(toggle, list);
    copy.append(details);
  }

  row.append(marker, copy);
  return row;
}

function setView(view: "idle" | "loading" | "result" | "error"): void {
  report.dataset.state = view;
  idle.hidden = view !== "idle";
  loading.hidden = view !== "loading";
  result.hidden = view !== "result";
  error.hidden = view !== "error";
}

function requireElement<T extends Element>(selector: string): T {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (entry.isIntersecting) entry.target.classList.add("in-view");
  }
}, { threshold: 0.16 });

for (const element of document.querySelectorAll(".method-copy,.method-list li,.provenance>*,.final-cta")) {
  observer.observe(element);
}
