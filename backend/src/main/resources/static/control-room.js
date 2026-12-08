import {
  examples,
  createDemo,
  demoTransitions,
  demoTriage,
} from "./control-room-demo.js";

const $ = (id) => document.getElementById(id);
const demo = new URLSearchParams(location.search).get("demo") === "1";
const state = {
  requests: [],
  filter: "active",
  loaded: false,
  refreshing: false,
  journeyVersion: 0,
};
const labels = {
  urgence: "Emergency",
  cardiologie: "Cardiology",
  pediatrie: "Pediatrics",
  generaliste: "General practice",
  dermatologie: "Dermatology",
  gastroenterologie: "Gastroenterology",
  gynecologie: "Gynecology",
  ophtalmologie: "Ophthalmology",
  orl: "ENT",
  neurologie: "Neurology",
  pneumologie: "Pulmonology",
  PENDING: "Waiting",
  RESERVED: "Reserved",
  PROPOSED: "Proposed",
  ACCEPTED: "In consultation",
  CLOSED: "Closed",
  FAILED: "Failed",
  REFUSED: "Refused",
};
const eventLabels = {
  "request.created.v1": "Request received",
  "request.triaged.v1": "Triage completed",
  "dispatch.proposed.v1": "Care connection proposed",
  "dispatch.accepted.v1": "Professional accepted",
  "dispatch.closed.v1": "Consultation closed",
  "dispatch.refused.v1": "Proposal refused",
  "dispatch.timed-out.v1": "Proposal timed out",
  "triage.failed.v1": "Triage failed",
  "availability.changed.v1": "Availability updated",
};
const statusTone = (status) =>
  ({
    PENDING: "warning",
    RESERVED: "info",
    PROPOSED: "info",
    ACCEPTED: "success",
    CLOSED: "success",
    FAILED: "danger",
    REFUSED: "warning",
  })[status] || "neutral";
const active = (r) => !["CLOSED", "FAILED"].includes(r.status);
const waiting = (r) => r.status === "PENDING";
const urgent = (r) => Number(r.urgencyScore) >= 3;
const label = (value) => labels[value] || value || "Unspecified";
const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
const pct = (value) => `${number(value).toFixed(1)}%`;
const milliseconds = (value) =>
  value == null
    ? "—"
    : number(value) >= 1000
      ? `${(number(value) / 1000).toFixed(1)} s`
      : `${Math.round(number(value))} ms`;
const shortId = (value) =>
  String(value || "Unknown").length > 14
    ? `${String(value).slice(0, 8)}…`
    : String(value || "Unknown");
const time = (value) =>
  value && Number.isFinite(Date.parse(value))
    ? new Date(value).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    : "Time unavailable";
const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const text = (id, value) => {
  $(id).textContent = value;
};

function priority(score) {
  const value = number(score);
  const tone = value >= 3 ? "danger" : value === 2 ? "warning" : "neutral";
  const name =
    value >= 3
      ? "High"
      : value === 2
        ? "Medium"
        : value === 1
          ? "Low"
          : "Unspecified";
  return `<span class="badge ${tone}">${name} · ${escape(score)}</span>`;
}

async function readJson(path, { allowNotFound = false, ...options } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.method === "POST" ? 45000 : 10000,
  );
  try {
    const response = await fetch(path, {
      ...options,
      signal: controller.signal,
      cache: "no-store",
      headers: { Accept: "application/json", ...options.headers },
    });
    if (allowNotFound && response.status === 404) return null;
    if (!response.ok)
      throw new Error(`The server returned HTTP ${response.status}.`);
    return await response.json();
  } catch (error) {
    if (error.name === "AbortError")
      throw new Error("The server took too long to respond. Please try again.");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function renderSnapshot(summary, requests) {
  state.requests = requests;
  state.loaded = true;
  const { metrics: m, availability: a, events: e } = summary;
  const urgentWaiting = requests.filter((r) => waiting(r) && urgent(r)).length;
  text("metric-waiting", m.pendingRequests);
  text(
    "metric-urgent",
    `${urgentWaiting} high-priority ${urgentWaiting === 1 ? "request" : "requests"} waiting`,
  );
  text("metric-available", a.availableSlots);
  text(
    "metric-capacity",
    `${a.totalSlots} total slots · ${a.availableCapacity} available capacity`,
  );
  text("metric-service", pct(m.serviceRatePct));
  text(
    "metric-closed",
    `${number(m.acceptedRequests) + number(m.closedRequests)} accepted or closed / ${m.totalRequests} total`,
  );
  text("metric-latency", milliseconds(m.p95TtfaMs));
  text(
    "pulse-title",
    urgentWaiting
      ? `${urgentWaiting} high-priority ${urgentWaiting === 1 ? "request needs" : "requests need"} a connection.`
      : m.pendingRequests
        ? `${m.pendingRequests} ${m.pendingRequests === 1 ? "request is" : "requests are"} waiting for care.`
        : "The waiting queue is clear.",
  );
  text(
    "pulse-description",
    `${a.availableSlots} of ${a.totalSlots} care slots are available across ${(a.specialties || []).length} specialties. ${demo ? "You are exploring a fictional network snapshot." : "Open a request to inspect its recorded journey."}`,
  );
  const blocked = (a.specialties || []).filter(
    (s) =>
      number(s.availableSlots) === 0 &&
      requests.some((r) => waiting(r) && r.specialtyHint === s.specialtyTag),
  );
  const signals = [];
  if (urgentWaiting)
    signals.push(
      `<span class="signal-danger">${urgentWaiting} high-priority requests waiting</span>`,
    );
  blocked.forEach((s) =>
    signals.push(
      `<span class="signal-warn">${escape(label(s.specialtyTag))}: waiting requests, no available slots</span>`,
    ),
  );
  if (number(e.unpublishedEvents))
    signals.push(
      `<span class="signal-warn">${number(e.unpublishedEvents)} events awaiting publication</span>`,
    );
  $("attention").innerHTML =
    signals.join("") ||
    '<span class="signal-ok">No high-priority queue or capacity alerts in this snapshot.</span>';
  renderQueue();
  renderCapacity(a.specialties || []);
  renderActivity(e);
  text(
    "updated",
    `${demo ? "Sample snapshot" : "Last complete snapshot"} · ${time(summary.generatedAt)}`,
  );
}

function renderQueue() {
  if (!state.loaded) return;
  const query = $("search").value.trim().toLocaleLowerCase();
  const rows = state.requests
    .filter((r) => {
      const matches =
        state.filter === "active"
          ? active(r)
          : state.filter === "urgent"
            ? active(r) && urgent(r)
            : true;
      return (
        matches &&
        `${r.id} ${r.specialtyHint} ${label(r.specialtyHint)}`
          .toLocaleLowerCase()
          .includes(query)
      );
    })
    .sort(
      (a, b) =>
        number(b.urgencyScore) - number(a.urgencyScore) ||
        Date.parse(a.createdAt) - Date.parse(b.createdAt),
    );
  text("queue-count", rows.length);
  // Cap rendered rows to keep a large API snapshot responsive; the count remains the full filtered count.
  $("request-rows").innerHTML =
    rows
      .slice(0, 100)
      .map(
        (r) => `<tr>
    <td><button class="case-id" data-request="${escape(r.id)}" title="${escape(r.id)}">${escape(shortId(r.id))}</button><div class="case-meta">Received ${escape(time(r.createdAt))}</div></td>
    <td>${escape(label(r.specialtyHint))}</td><td>${priority(r.urgencyScore)}</td>
    <td><span class="journey-state ${r.status === "PENDING" ? "pending" : r.status === "CLOSED" ? "closed" : ""}"><span class="state-dot" aria-hidden="true"></span>${escape(label(r.status))}</span></td>
    <td><button class="row-arrow" data-request="${escape(r.id)}" aria-label="View journey for ${escape(r.id)}">↗</button></td>
  </tr>`,
      )
      .join("") ||
    '<tr><td colspan="5" class="empty">No requests match this view.</td></tr>';
  text(
    "queue-footnote",
    rows.length > 100
      ? "Showing first 100 matches"
      : demo
        ? "Fictional sample cases"
        : "Updates every 5 seconds",
  );
}

function renderCapacity(specialties) {
  $("specialty-grid").innerHTML =
    [...specialties]
      .sort(
        (a, b) =>
          number(a.availableSlots) - number(b.availableSlots) ||
          label(a.specialtyTag).localeCompare(label(b.specialtyTag)),
      )
      .map((s) => {
        const width = Math.max(
          0,
          Math.min(
            100,
            (number(s.availableSlots) / Math.max(1, number(s.totalSlots))) *
              100,
          ),
        );
        return `<div><div class="specialty-head"><span>${escape(label(s.specialtyTag))}</span><span>${number(s.availableSlots)} / ${number(s.totalSlots)}</span></div><div class="capacity-track" role="meter" aria-label="Available ${escape(label(s.specialtyTag))} slots" aria-valuemin="0" aria-valuemax="${Math.max(1, number(s.totalSlots))}" aria-valuenow="${number(s.availableSlots)}"><div class="capacity-fill" style="width:${width}%"></div></div><div class="specialty-note">${number(s.busySlots)} busy · ${number(s.reservedSlots)} reserved${number(s.availableSlots) === 0 ? " · No available slots" : ""}</div></div>`;
      })
      .join("") ||
    '<p class="empty">No professional availability has been recorded yet.</p>';
}

function renderActivity(events) {
  text("backlog", `${number(events.unpublishedEvents)} unpublished`);
  $("backlog").className =
    `badge ${number(events.unpublishedEvents) ? "warning" : "success"}`;
  $("activity").innerHTML =
    [...(events.recentEvents || [])]
      .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt))
      .slice(0, 8)
      .map(
        (e) =>
          `<li><span class="activity-dot" aria-hidden="true"></span><div class="activity-copy"><strong>${escape(eventLabels[e.eventType] || e.eventType)}</strong><p>${escape(shortId(e.aggregateId))} · ${e.published ? "Published" : "Awaiting publication"}</p></div><time datetime="${escape(e.occurredAt)}">${escape(time(e.occurredAt))}</time></li>`,
      )
      .join("") ||
    '<li class="empty">Events will appear here as requests move through the engine.</li>';
}

async function refresh() {
  if (demo || state.refreshing || document.hidden) return;
  state.refreshing = true;
  $("refresh").disabled = true;
  try {
    const [summary, requests] = await Promise.all([
      readJson("/api/v2/analytics/summary"),
      readJson("/api/dispatch-requests"),
    ]);
    if (
      !summary.metrics ||
      !summary.availability ||
      !summary.events ||
      !Array.isArray(requests)
    )
      throw new Error("The server returned an unexpected snapshot format.");
    renderSnapshot(summary, requests);
    $("error-banner").hidden = true;
    text("connection", "Live · every 5 seconds");
    $("connection").className = "connection live";
  } catch (error) {
    text(
      "connection",
      state.loaded ? "Connection lost · stale data" : "Offline",
    );
    $("connection").className = "connection offline";
    $("error-banner").hidden = false;
    $("error-banner").innerHTML =
      `${state.loaded ? "Live updates stopped. The last complete snapshot remains visible." : "The dispatch engine is unavailable. Start the backend to connect, or explore the sample preview."} ${escape(error.message)} <a href="control-room.html?demo=1">Open sample preview ↗</a>`;
    if (!state.loaded) {
      text("pulse-title", "Your control room is ready.");
      text(
        "pulse-description",
        "Connect your dispatch engine for live data, or explore the sample preview to see the patient journey.",
      );
      $("request-rows").innerHTML =
        '<tr><td colspan="5" class="empty">No live snapshot available.</td></tr>';
      $("specialty-grid").innerHTML =
        '<p class="empty">Availability will appear when the engine connects.</p>';
      $("activity").innerHTML =
        '<li class="empty">No live events available.</li>';
      text("attention", "Live signals are unavailable while disconnected.");
    }
  } finally {
    state.refreshing = false;
    $("refresh").disabled = false;
  }
}

async function openJourney(id) {
  const version = ++state.journeyVersion;
  $("journey-content").innerHTML =
    '<h2 id="journey-title">Loading patient journey…</h2>';
  if (!$("journey-dialog").open) $("journey-dialog").showModal();
  try {
    const request = demo
      ? state.requests.find((r) => r.id === id)
      : await readJson(`/requests/${encodeURIComponent(id)}`);
    if (!request) throw new Error("This request is no longer available.");
    const [transitions, feedback] = demo
      ? [demoTransitions(request), []]
      : await Promise.all([
          readJson(`/requests/${encodeURIComponent(id)}/transitions`),
          readJson(
            `/api/v2/requests/${encodeURIComponent(id)}/triage-feedback`,
            { allowNotFound: true },
          ),
        ]);
    if (version !== state.journeyVersion || !$("journey-dialog").open) return;
    $("journey-content").innerHTML =
      `<h2 id="journey-title">${escape(shortId(request.id))}</h2><p class="journey-subtitle">${escape(request.id)}${demo ? " · Fictional sample case" : ""}</p><div class="journey-details">${priority(request.urgencyScore)}<span class="badge neutral">${escape(label(request.specialtyHint))}</span><span class="badge ${statusTone(request.status)}">${escape(label(request.status))}</span></div><blockquote class="patient-message" dir="auto">${escape(request.patientText || "No patient text recorded.")}</blockquote><p class="journey-subtitle">Assigned professional: <strong>${escape(request.assignedProfessionalName || "Not assigned")}</strong></p>${request.failureReason ? `<p class="result-safety">${escape(request.failureReason)}</p>` : ""}<ol class="timeline">${transitions.map((t) => `<li><strong>${escape(label(t.toStatus))}</strong><p>${escape(t.reason || "No transition reason recorded.")}</p><time datetime="${escape(t.occurredAt)}">${escape(time(t.occurredAt))}</time></li>`).join("") || "<li>No transitions recorded yet.</li>"}</ol>${renderFeedbackPanel(request, feedback)}`;
  } catch (error) {
    if (version !== state.journeyVersion || !$("journey-dialog").open) return;
    $("journey-content").innerHTML =
      `<h2 id="journey-title">Journey unavailable</h2><p class="patient-message">${escape(error.message)}</p>`;
  }
}

function renderFeedbackPanel(request, feedback) {
  if (feedback === null) return "";
  const items = feedback
    .map(
      (entry) =>
        `<li><strong>${escape(label(entry.correctedSpecialtyHint || entry.originalSpecialtyHint))}</strong><span>${entry.correctedUrgencyScore == null ? "Urgency unchanged" : `Urgency ${escape(entry.correctedUrgencyScore)}`}</span><p>${escape(entry.comment || "No reviewer comment.")}</p><time datetime="${escape(entry.createdAt)}">${escape(time(entry.createdAt))}</time></li>`,
    )
    .join("");
  const existing = items
    ? `<ul class="feedback-list">${items}</ul>`
    : '<p class="feedback-empty">No human correction recorded for this request.</p>';
  if (demo) {
    return `<section class="feedback-panel"><h3>Triage feedback</h3>${existing}</section>`;
  }
  return `<section class="feedback-panel"><h3>Triage feedback</h3>${existing}<form id="triage-feedback-form" data-request="${escape(request.id)}"><div class="feedback-grid"><label>Correct specialty<input name="correctedSpecialtyHint" maxlength="80" placeholder="${escape(label(request.specialtyHint))}" /></label><label>Correct urgency<select name="correctedUrgencyScore"><option value="">Unchanged</option><option value="0">0 · Unspecified</option><option value="1">1 · Low</option><option value="2">2 · Medium</option><option value="3">3 · High</option></select></label></div><label>Reviewer<input name="reviewer" maxlength="120" placeholder="Care reviewer" /></label><label>Comment<textarea name="comment" rows="3" maxlength="2000" placeholder="Why should this triage be corrected?"></textarea></label><label class="feedback-check"><input name="usableForTraining" type="checkbox" /> Use this correction for future training export</label><p class="feedback-message" aria-live="polite"></p><button class="button primary" type="submit">Save correction <span aria-hidden="true">→</span></button></form></section>`;
}

function renderTriage(result, elapsed) {
  const safety = String(result.mode || "").includes("safety-floor");
  const confidence =
    result.confidence == null
      ? "Not supplied"
      : pct(number(result.confidence) * 100);
  $("triage-result").innerHTML =
    `<div class="eyebrow">${demo ? "RECORDED SAMPLE RESPONSE" : "PROVIDER RESPONSE"}</div><div class="result-top"><strong>${escape(label(result.specialtyHint))}</strong>${priority(result.urgencyScore)}</div><p class="result-reason">${escape(result.urgencyReason || "The provider did not supply an explanation.")}</p>${safety ? '<p class="result-safety">Safety floor applied · deterministic rules raised the priority or changed the routing. Review this result.</p>' : ""}<dl class="result-grid"><div><dt>Provider / model</dt><dd>${escape(result.sourceModel || "Not supplied")}</dd></div><div><dt>Mode</dt><dd>${escape(result.mode || "Not supplied")}</dd></div><div><dt>Model confidence</dt><dd>${escape(confidence)}</dd></div><div><dt>Round-trip time</dt><dd>${demo ? "Sample · not measured" : escape(milliseconds(elapsed))}</dd></div></dl><p><strong>Extracted symptoms:</strong> ${escape((result.symptoms || []).join(", ") || "None supplied")}</p><p class="fine-print">Dispatch assistance for review. Model confidence is not a measure of clinical certainty.</p>`;
}

document.querySelectorAll("[data-filter]").forEach((button) =>
  button.addEventListener("click", () => {
    state.filter = button.dataset.filter;
    document
      .querySelectorAll("[data-filter]")
      .forEach((b) => b.setAttribute("aria-pressed", String(b === button)));
    renderQueue();
  }),
);
$("search").addEventListener("input", renderQueue);
$("request-rows").addEventListener("click", (event) => {
  const button = event.target.closest("[data-request]");
  if (button) openJourney(button.dataset.request);
});
$("close-journey").addEventListener("click", () => $("journey-dialog").close());
$("journey-dialog").addEventListener("close", () => {
  state.journeyVersion++;
});
$("journey-dialog").addEventListener("submit", async (event) => {
  if (event.target.id !== "triage-feedback-form") return;
  event.preventDefault();
  const form = event.target;
  const requestId = form.dataset.request;
  const data = new FormData(form);
  const payload = {
    correctedSpecialtyHint:
      data.get("correctedSpecialtyHint")?.toString().trim() || null,
    correctedUrgencyScore:
      data.get("correctedUrgencyScore") === ""
        ? null
        : Number(data.get("correctedUrgencyScore")),
    reviewer: data.get("reviewer")?.toString().trim() || null,
    comment: data.get("comment")?.toString().trim() || null,
    usableForTraining: data.get("usableForTraining") === "on",
  };
  const message = form.querySelector(".feedback-message");
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  message.textContent = "Saving correction…";
  try {
    await readJson(
      `/api/v2/requests/${encodeURIComponent(requestId)}/triage-feedback`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    );
    message.textContent = "Correction saved.";
    await openJourney(requestId);
  } catch (error) {
    message.textContent = error.message;
  } finally {
    submit.disabled = false;
  }
});
document.querySelectorAll("[data-example]").forEach((button) =>
  button.addEventListener("click", () => {
    $("patient-text").value = examples[button.dataset.example];
    $("triage-result").replaceChildren();
    $("patient-text").focus();
  }),
);
$("patient-text").addEventListener("input", () =>
  $("triage-result").replaceChildren(),
);
$("triage-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = $("patient-text").value.trim();
  if (!input) {
    $("patient-text").focus();
    return;
  }
  $("analyze").disabled = true;
  $("patient-text").disabled = true;
  document.querySelectorAll("[data-example]").forEach((b) => {
    b.disabled = true;
  });
  text("analyze", demo ? "Loading sample…" : "Analyzing…");
  text(
    "triage-result",
    demo
      ? "Loading recorded example response…"
      : "Waiting for the configured triage provider…",
  );
  const started = performance.now();
  try {
    const result = demo
      ? demoTriage(input)
      : await readJson("/ai/triage", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: input }),
        });
    renderTriage(result, performance.now() - started);
  } catch (error) {
    text("triage-result", error.message);
  } finally {
    $("analyze").disabled = false;
    $("patient-text").disabled = false;
    document.querySelectorAll("[data-example]").forEach((b) => {
      b.disabled = false;
    });
    $("analyze").innerHTML =
      `${demo ? "View sample triage" : "Explore triage"} <span aria-hidden="true">→</span>`;
  }
});
$("refresh").addEventListener("click", refresh);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
});

if (demo) {
  const snapshot = createDemo();
  $("mode-banner").hidden = false;
  $("preview-link").hidden = true;
  $("refresh").hidden = true;
  text("connection", "Sample preview");
  $("connection").className = "connection demo";
  text(
    "triage-mode-note",
    "Choose an example to view its recorded response. Custom messages require a live connection.",
  );
  $("analyze").innerHTML =
    'View sample triage <span aria-hidden="true">→</span>';
  renderSnapshot(snapshot.summary, snapshot.requests);
} else {
  refresh();
  setInterval(refresh, 5000);
}
