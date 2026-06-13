// js/data.js — Static data, constants, and shared state
// MindEase: AI-powered mental wellness companion for Indian exam students

"use strict";

// ── API config ──────────────────────────────────────────────────────────────
/** @constant {string} Anthropic Messages API endpoint */
const API_URL = "https://api.anthropic.com/v1/messages";

/** @constant {string} Model to use for AI responses */
const API_MODEL = "claude-sonnet-4-6";

/** @constant {RegExp} Valid Anthropic API key pattern */
const API_KEY_PATTERN = /^sk-ant-[A-Za-z0-9_-]{20,}$/;

/** @constant {number} Maximum journal entry length (characters) */
const MAX_JOURNAL_LENGTH = 2000;

/** @constant {number} Minimum journal entry length to enable analysis */
const MIN_JOURNAL_LENGTH = 10;

/** @constant {number} Max chat history turns to send to API */
const CHAT_HISTORY_LIMIT = 10;

// ── App state ────────────────────────────────────────────────────────────────
/**
 * Centralised mutable application state.
 * API key is held in memory only — never persisted to localStorage.
 * @type {Object}
 */
const state = {
  /** @type {string} Anthropic API key (memory-only, never serialised) */
  apiKey: "",
  /** @type {boolean} True when no key is present; uses simulated responses */
  demoMode: true,
  /** @type {string|null} Currently selected mood key */
  selectedMood: null,
  /** @type {string|null} Currently selected exam name */
  selectedExam: null,
  /** @type {Array<{role: string, content: string}>} Conversation history */
  chatHistory: [],
  /** @type {boolean} Whether breathing exercise is running */
  breathActive: false,
  /** @type {number} Current breath phase index (0=inhale,1=hold,2=exhale) */
  breathPhaseIdx: 0,
  /** @type {number} Completed breath cycle count */
  breathCount: 0,
  /** @type {number|null} Active setInterval handle */
  breathInterval: null,
};

// ── Mood data ────────────────────────────────────────────────────────────────
/** @type {Array<{key:string, emoji:string, label:string}>} */
const MOODS = [
  { key: "overwhelmed", emoji: "😰", label: "Overwhelmed" },
  { key: "anxious",     emoji: "😟", label: "Anxious" },
  { key: "okay",        emoji: "😐", label: "Okay" },
  { key: "focused",     emoji: "😤", label: "Focused" },
  { key: "motivated",   emoji: "🔥", label: "Motivated" },
];

/** Supported high-stakes Indian exams this app targets */
const SUPPORTED_EXAMS = ["NEET", "JEE", "CUET", "CAT", "GATE", "UPSC"];

// ── Weekly mood history (demo data) ─────────────────────────────────────────
/** @type {Array<{day:string, height:number, color:string, label:string}>} */
const WEEK_MOOD = [
  { day: "Mon", height: 45, color: "#AFA9EC", label: "Anxious" },
  { day: "Tue", height: 35, color: "#F09595", label: "Overwhelmed" },
  { day: "Wed", height: 60, color: "#5DCAA5", label: "Okay" },
  { day: "Thu", height: 75, color: "#5DCAA5", label: "Focused" },
  { day: "Fri", height: 55, color: "#AFA9EC", label: "Anxious" },
  { day: "Sat", height: 90, color: "#1D9E75", label: "Motivated" },
  { day: "Sun", height: 20, color: "#F09595", label: "Low" },
];

// ── Stress triggers (demo data) ──────────────────────────────────────────────
/** @type {Array<{label:string, pct:number, badge:string, badgeText:string}>} */
const STRESS_TRIGGERS = [
  { label: "Mock test anxiety",   pct: 80, badge: "badge-red",   badgeText: "High" },
  { label: "Revision retention",  pct: 55, badge: "badge-amber", badgeText: "Medium" },
  { label: "Time pressure",       pct: 60, badge: "badge-amber", badgeText: "Medium" },
  { label: "Sleep quality",       pct: 28, badge: "badge-green", badgeText: "Low" },
];

/** Maps badge CSS class to fill colour for the stress meter bar */
const TRIGGER_FILL_COLORS = {
  "badge-red":   "#E24B4A",
  "badge-amber": "#EF9F27",
  "badge-green": "#1D9E75",
};

/** @param {number} pct Percentage value 0-100 */
function _badgeFromPct(pct) {
  if (pct > 75) return { badge: "badge-red",   badgeText: "High" };
  if (pct > 40) return { badge: "badge-amber", badgeText: "Medium" };
  return           { badge: "badge-green", badgeText: "Low" };
}

// ── Journal recurring themes (demo data) ─────────────────────────────────────
/** @type {Array<{label:string, cls:string, icon:string}>} */
const THEMES = [
  { label: "Organic Chemistry",   cls: "pill-stress", icon: "ti-alert-triangle" },
  { label: "Mock Test Scores",    cls: "pill-stress", icon: "ti-alert-triangle" },
  { label: "Revision schedule",   cls: "pill-focus",  icon: "ti-clock" },
  { label: "Time management",     cls: "pill-focus",  icon: "ti-clock" },
  { label: "Self-doubt",          cls: "pill-mood",   icon: "ti-heart" },
  { label: "Parental pressure",   cls: "pill-mood",   icon: "ti-heart" },
];

// ── Streak (demo — last 7 days) ──────────────────────────────────────────────
/** @type {Array<{label:string, state:'done'|'today'|'miss'}>} */
const STREAK_DAYS = [
  { label: "M", state: "done" },
  { label: "T", state: "done" },
  { label: "W", state: "done" },
  { label: "T", state: "done" },
  { label: "F", state: "done" },
  { label: "S", state: "today" },
  { label: "S", state: "miss" },
];

// ── Affirmations (Indian exam context) ───────────────────────────────────────
const AFFIRMATIONS = [
  "Every small step in revision counts. You don't need to know everything — you need to know enough, and you're building that every day.",
  "Feeling anxious before an exam means you care. That caring is the same energy that will carry you through.",
  "You've solved hard problems before. This one is no different — just new territory.",
  "Rest is not laziness. Sleep helps your brain consolidate everything you've studied.",
  "Comparison is the thief of study time. Your pace, your journey.",
  "One bad mock test doesn't define your ability. It shows you exactly where to focus next.",
  "The student you are today is smarter than the one who started this journey.",
  "Stress is just your brain saying 'this matters'. You can work with that energy.",
  "Progress in small doses still adds up to something remarkable.",
  "It's okay to not have it all figured out. Keep moving — clarity comes through action.",
];

// ── Wellness checklist tasks ──────────────────────────────────────────────────
const WELLNESS_TASKS = [
  "5-minute walk before your evening study session",
  "Drink 2 glasses of water between study blocks",
  "Do one breathing exercise before sleep",
  "Write 3 things you studied well today",
];

// ── Breathing phases (4-7-8 technique) ───────────────────────────────────────
/** @type {Array<{label:string, duration:number, scale:string, bg:string, border:string, color:string}>} */
const BREATH_PHASES = [
  { label: "Breathe in",  duration: 4, scale: "1.3", bg: "#E1F5EE", border: "#1D9E75", color: "#085041" },
  { label: "Hold",        duration: 7, scale: "1.3", bg: "#EEEDFE", border: "#7F77DD", color: "#3C3489" },
  { label: "Breathe out", duration: 8, scale: "1",   bg: "#E6F1FB", border: "#378ADD", color: "#0C447C" },
];

/** @constant {number} Number of full 4-7-8 cycles before auto-stop */
const BREATH_CYCLES = 4;

/**
 * Validates an Anthropic API key format.
 * @param {string} key
 * @returns {boolean}
 */
function isValidApiKey(key) {
  if (typeof key !== "string") return false;
  return API_KEY_PATTERN.test(key.trim());
}

/**
 * Sanitises a stress-trigger percentage to a clamped integer 0-100.
 * @param {number} pct
 * @returns {number}
 */
function clampPct(pct) {
  return Math.max(0, Math.min(100, Math.round(pct)));
}

if (typeof module !== "undefined") {
  module.exports = {
    API_URL, API_MODEL, API_KEY_PATTERN, MAX_JOURNAL_LENGTH,
    MIN_JOURNAL_LENGTH, CHAT_HISTORY_LIMIT,
    state, MOODS, SUPPORTED_EXAMS, WEEK_MOOD, STRESS_TRIGGERS,
    TRIGGER_FILL_COLORS, THEMES, STREAK_DAYS, AFFIRMATIONS,
    WELLNESS_TASKS, BREATH_PHASES, BREATH_CYCLES,
    isValidApiKey, clampPct, _badgeFromPct,
  };
}
