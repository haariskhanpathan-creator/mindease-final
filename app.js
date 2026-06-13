// js/app.js — Bootstrap, tab routing, and toolkit rendering
"use strict";

// ── Tab switching ─────────────────────────────────────────────────────────────
/**
 * Switches the visible tab and its associated panel.
 * Updates aria-selected on tab buttons for screen-reader accessibility.
 * @param {string} name - Tab data-tab value (e.g. "companion", "insights")
 */
function switchTab(name) {
  document.querySelectorAll(".tab").forEach((t) => {
    const isActive = t.dataset.tab === name;
    t.classList.toggle("active", isActive);
    t.setAttribute("aria-selected", isActive ? "true" : "false");
  });
  document.querySelectorAll(".panel").forEach((p) => {
    p.classList.toggle("active", p.id === `panel-${name}`);
  });
}

// ── Streak row ────────────────────────────────────────────────────────────────
/**
 * Renders the 7-day check-in streak row using STREAK_DAYS data.
 * Creates accessible day chips with ARIA labels.
 */
function renderStreak() {
  const row = document.getElementById("streak-row");
  if (!row) return;

  // Use DocumentFragment for efficient single-pass DOM insertion
  const fragment = document.createDocumentFragment();
  STREAK_DAYS.forEach(({ label, state: s }) => {
    const div = document.createElement("div");
    div.className = `streak-day streak-${s}`;
    div.textContent = label;
    div.setAttribute("aria-label", _streakAriaLabel(s, label));
    fragment.appendChild(div);
  });
  row.innerHTML = "";
  row.appendChild(fragment);
}

/**
 * Returns a human-readable ARIA label for a streak day chip.
 * @param {'done'|'today'|'miss'} s - Streak state
 * @param {string} label - Day letter
 * @returns {string}
 */
function _streakAriaLabel(s, label) {
  if (s === "done")  return `${label}: checked in`;
  if (s === "today") return `${label}: today`;
  return `${label}: missed`;
}

// ── Affirmations ──────────────────────────────────────────────────────────────
let _affirmIdx = 0;

/**
 * Cycles to the next affirmation and updates the affirmation box text.
 * Wraps around to the start of the AFFIRMATIONS array.
 */
function nextAffirmation() {
  _affirmIdx = (_affirmIdx + 1) % AFFIRMATIONS.length;
  const box = document.getElementById("affirmation-box");
  if (box) box.textContent = `"${AFFIRMATIONS[_affirmIdx]}"`;
}

// ── Wellness checklist ────────────────────────────────────────────────────────
/**
 * Renders the daily wellness checklist from WELLNESS_TASKS data.
 * Each task gets a unique ID for its label/input pair.
 */
function renderWellnessList() {
  const ul = document.getElementById("wellness-list");
  if (!ul) return;

  const fragment = document.createDocumentFragment();
  WELLNESS_TASKS.forEach((task, i) => {
    const li = document.createElement("li");
    const id = `wt-${i}`;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.id = id;

    const lbl = document.createElement("label");
    lbl.setAttribute("for", id);
    // textContent is safe — no HTML injection
    lbl.textContent = task;

    li.appendChild(checkbox);
    li.appendChild(lbl);
    fragment.appendChild(li);
  });
  ul.innerHTML = "";
  ul.appendChild(fragment);
}

// ── Init ──────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  renderStreak();
  renderInsights();
  renderWellnessList();

  const box = document.getElementById("affirmation-box");
  if (box) box.textContent = `"${AFFIRMATIONS[0]}"`;
});

if (typeof module !== "undefined") module.exports = { _streakAriaLabel, renderStreak, nextAffirmation, renderWellnessList, switchTab };
