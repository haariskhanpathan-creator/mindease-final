// js/insights.js — Render mood chart, stress triggers, and theme pills
"use strict";

/**
 * Top-level entry point: renders all three Insights sub-sections.
 * Called from app.js on DOMContentLoaded.
 */
function renderInsights() {
  _renderMoodChart();
  _renderStressTriggers();
  _renderThemePills();
}

/**
 * Renders the 7-day mood bar chart using the WEEK_MOOD data array.
 * Uses DocumentFragment for a single reflow.
 */
function _renderMoodChart() {
  const wrap   = document.getElementById("mood-chart");
  const labels = document.getElementById("chart-labels");
  if (!wrap || !labels) return;

  const barFragment   = document.createDocumentFragment();
  const labelFragment = document.createDocumentFragment();

  WEEK_MOOD.forEach(({ day, height, color, label }) => {
    // Bar
    const bar = document.createElement("div");
    bar.className = "chart-bar";
    bar.style.height     = `${height}%`;
    bar.style.background = color;
    bar.title = `${day}: ${label}`;
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", `${day}: ${label}`);
    barFragment.appendChild(bar);

    // Label
    const lbl = document.createElement("span");
    lbl.className   = "chart-label";
    lbl.textContent = day;
    labelFragment.appendChild(lbl);
  });

  wrap.innerHTML   = "";
  labels.innerHTML = "";
  wrap.appendChild(barFragment);
  labels.appendChild(labelFragment);
}

/**
 * Renders the stress-trigger progress bars from STRESS_TRIGGERS data.
 * Uses textContent for all user-facing label strings to prevent XSS.
 */
function _renderStressTriggers() {
  const container = document.getElementById("stress-triggers");
  if (!container) return;

  const fragment = document.createDocumentFragment();

  STRESS_TRIGGERS.forEach(({ label, pct, badge, badgeText }) => {
    const fillColor = TRIGGER_FILL_COLORS[badge] || "#1D9E75";

    const item = document.createElement("div");
    item.className = "trigger-item";

    const header = document.createElement("div");
    header.className = "trigger-header";

    const nameSpan = document.createElement("span");
    nameSpan.className   = "trigger-name";
    nameSpan.textContent = label; // safe: textContent

    const badgeSpan = document.createElement("span");
    badgeSpan.className   = `badge ${badge}`;
    badgeSpan.textContent = badgeText;

    header.appendChild(nameSpan);
    header.appendChild(badgeSpan);

    const meter = document.createElement("div");
    meter.className = "stress-meter";
    meter.setAttribute("role", "meter");
    meter.setAttribute("aria-label", `${label} stress level ${pct}%`);
    meter.setAttribute("aria-valuenow", String(pct));
    meter.setAttribute("aria-valuemin", "0");
    meter.setAttribute("aria-valuemax", "100");

    const fill = document.createElement("div");
    fill.className        = "stress-fill";
    fill.style.width      = `${pct}%`;
    fill.style.background = fillColor;

    meter.appendChild(fill);
    item.appendChild(header);
    item.appendChild(meter);
    fragment.appendChild(item);
  });

  container.innerHTML = "";
  container.appendChild(fragment);
}

/**
 * Renders insight theme pills from the THEMES data array.
 * Icon class comes from a controlled set of Tabler icon names in data.js.
 */
function _renderThemePills() {
  const container = document.getElementById("insight-pills");
  if (!container) return;

  const fragment = document.createDocumentFragment();

  THEMES.forEach(({ label, cls, icon }) => {
    const pill = document.createElement("span");
    pill.className = `insight-pill ${cls}`;

    const iconEl = document.createElement("i");
    iconEl.className = `ti ${icon}`;
    iconEl.style.fontSize = "12px";
    iconEl.setAttribute("aria-hidden", "true");

    pill.appendChild(iconEl);
    pill.appendChild(document.createTextNode(` ${label}`));
    fragment.appendChild(pill);
  });

  container.innerHTML = "";
  container.appendChild(fragment);
}

if (typeof module !== "undefined") {
  module.exports = { renderInsights, _renderMoodChart, _renderStressTriggers, _renderThemePills };
}
