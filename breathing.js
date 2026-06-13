// js/breathing.js — 4-7-8 guided breathing exercise
"use strict";

/**
 * Starts or stops the 4-7-8 guided breathing exercise.
 * Toggles state.breathActive and delegates to _stopBreathing or _runBreathPhase.
 */
function startBreathing() {
  if (state.breathActive) {
    _stopBreathing();
    return;
  }

  state.breathActive   = true;
  state.breathPhaseIdx = 0;
  state.breathCount    = 0;

  const btn = document.getElementById("breath-btn");
  if (btn) btn.textContent = "Stop";

  _runBreathPhase();
}

/**
 * Resets the breathing exercise to its default idle state.
 * Clears the active interval and restores all UI elements.
 */
function _stopBreathing() {
  clearInterval(state.breathInterval);
  state.breathActive   = false;
  state.breathInterval = null;

  const btn    = document.getElementById("breath-btn");
  const circle = document.getElementById("breath-circle");
  const label  = document.getElementById("breath-label");

  if (btn)    btn.textContent           = "Start breathing exercise";
  if (circle) {
    circle.style.transform   = "";
    circle.style.background  = "#E1F5EE";
    circle.style.borderColor = "#1D9E75";
    circle.style.color       = "#085041";
    circle.textContent       = "Start";
  }
  if (label)  label.textContent = "Press start to begin guided breathing";
}

/**
 * Executes a single breath phase (inhale / hold / exhale).
 * Schedules the next phase via setInterval at 1-second ticks.
 * Auto-stops after BREATH_CYCLES complete cycles.
 */
function _runBreathPhase() {
  if (!state.breathActive) return;

  const phase  = BREATH_PHASES[state.breathPhaseIdx];
  const circle = document.getElementById("breath-circle");
  const label  = document.getElementById("breath-label");

  if (circle) {
    circle.textContent       = phase.label;
    circle.style.transform   = `scale(${phase.scale})`;
    circle.style.background  = phase.bg;
    circle.style.borderColor = phase.border;
    circle.style.color       = phase.color;
  }
  if (label) {
    label.textContent = `${phase.label} — ${phase.duration} seconds`;
  }

  let remaining = phase.duration;

  state.breathInterval = setInterval(() => {
    remaining--;
    if (remaining > 0) return;

    clearInterval(state.breathInterval);
    state.breathInterval = null;

    // Advance to next phase; wrap around
    state.breathPhaseIdx = (state.breathPhaseIdx + 1) % BREATH_PHASES.length;

    // Completed one full cycle when we wrap back to phase 0
    if (state.breathPhaseIdx === 0) {
      state.breathCount++;
    }

    if (state.breathCount >= BREATH_CYCLES) {
      // All cycles complete — reset to idle
      state.breathActive = false;
      if (circle) {
        circle.textContent       = "Done!";
        circle.style.transform   = "";
        circle.style.background  = "#E1F5EE";
        circle.style.borderColor = "#1D9E75";
        circle.style.color       = "#085041";
      }
      if (label) {
        label.textContent = `Great job! You completed ${BREATH_CYCLES} breath cycles.`;
      }
      const btn = document.getElementById("breath-btn");
      if (btn) btn.textContent = "Start breathing exercise";
    } else {
      _runBreathPhase();
    }
  }, 1000);
}

if (typeof module !== "undefined") {
  module.exports = { startBreathing, _stopBreathing, _runBreathPhase };
}
