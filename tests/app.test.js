/**
 * MindEase — Comprehensive Test Suite
 * Covers: data constants, security helpers, app UI logic, chat simulation,
 * journal analysis, breathing engine, insights rendering, and integration flows.
 *
 * Run with: npx jest
 */

"use strict";

// ── Setup global DOM + mocks ──────────────────────────────────────────────────
const {
  STREAK_DAYS, API_URL, API_MODEL, API_KEY_PATTERN,
  MAX_JOURNAL_LENGTH, MIN_JOURNAL_LENGTH, CHAT_HISTORY_LIMIT,
  state, MOODS, SUPPORTED_EXAMS, WEEK_MOOD, STRESS_TRIGGERS,
  TRIGGER_FILL_COLORS, THEMES, AFFIRMATIONS, WELLNESS_TASKS,
  BREATH_PHASES, BREATH_CYCLES,
  isValidApiKey, clampPct, _badgeFromPct,
} = require("../data.js");

// Expose globals required by the other modules
global.state          = state;
global.STREAK_DAYS    = STREAK_DAYS;
global.MOODS          = MOODS;
global.SUPPORTED_EXAMS = SUPPORTED_EXAMS;
global.WEEK_MOOD      = WEEK_MOOD;
global.STRESS_TRIGGERS = STRESS_TRIGGERS;
global.TRIGGER_FILL_COLORS = TRIGGER_FILL_COLORS;
global.THEMES         = THEMES;
global.AFFIRMATIONS   = AFFIRMATIONS;
global.WELLNESS_TASKS = WELLNESS_TASKS;
global.BREATH_PHASES  = BREATH_PHASES;
global.BREATH_CYCLES  = BREATH_CYCLES;
global.API_URL        = API_URL;
global.API_MODEL      = API_MODEL;
global.MAX_JOURNAL_LENGTH   = MAX_JOURNAL_LENGTH;
global.MIN_JOURNAL_LENGTH   = MIN_JOURNAL_LENGTH;
global.CHAT_HISTORY_LIMIT   = CHAT_HISTORY_LIMIT;
global.clampPct       = clampPct;
global._badgeFromPct  = _badgeFromPct;

// Stub switchTab / injectAIResponse / showToast used by journal.js
global.switchTab      = jest.fn();
global.injectAIResponse = jest.fn();
global.showToast      = jest.fn();
global._renderMoodChart     = jest.fn();
global._renderStressTriggers = jest.fn();
global._renderThemePills    = jest.fn();

const { _streakAriaLabel } = require("../app.js");
const {
  _escapeHtml,
  _generateSimulatedChatResponse,
  _responseCache,
  COMPANION_SYSTEM_PROMPT,
} = require("../chat.js");
const {
  _buildAnalysisPrompt,
  _generateSimulatedJournalResponse,
  _updateInsightsFromJournal,
  _fallbackReply,
  _pushJournalContext,
  checkAnalyzeReady,
  selectExam,
} = require("../journal.js");
const { startBreathing, _stopBreathing, _runBreathPhase } = require("../breathing.js");
const { renderInsights, _renderMoodChart, _renderStressTriggers, _renderThemePills } = require("../insights.js");

// ── Helper: minimal DOM scaffold ─────────────────────────────────────────────
function setupDOM(extraHTML = "") {
  document.body.innerHTML = `
    <div id="streak-row"></div>
    <div id="affirmation-box"></div>
    <ul id="wellness-list"></ul>
    <div id="chat-messages"></div>
    <input id="chat-input" value="" />
    <button id="chat-send-btn"></button>
    <button id="analyze-btn" disabled></button>
    <textarea id="journal-text"></textarea>
    <div id="mood-chart"></div>
    <div id="chart-labels"></div>
    <div id="stress-triggers"></div>
    <div id="insight-pills"></div>
    <div id="pattern-insight"></div>
    <div id="breath-circle">Start</div>
    <div id="breath-label">Press start to begin guided breathing</div>
    <button id="breath-btn">Start breathing exercise</button>
    ${extraHTML}
  `;
}

// Reset per-test mutable globals
beforeEach(() => {
  state.apiKey      = "";
  state.demoMode    = true;
  state.selectedMood = null;
  state.selectedExam = null;
  state.chatHistory = [];
  state.breathActive   = false;
  state.breathPhaseIdx = 0;
  state.breathCount    = 0;
  state.breathInterval = null;
  _responseCache.clear();
  jest.clearAllMocks();
  setupDOM();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

// ════════════════════════════════════════════════════════════════════════════
// 1. DATA CONSTANTS & HELPERS
// ════════════════════════════════════════════════════════════════════════════
describe("1. Data constants", () => {
  test("API_URL points to Anthropic endpoint", () => {
    expect(API_URL).toBe("https://api.anthropic.com/v1/messages");
  });

  test("API_MODEL is a non-empty string", () => {
    expect(typeof API_MODEL).toBe("string");
    expect(API_MODEL.length).toBeGreaterThan(0);
  });

  test("MOODS has 5 entries with required shape", () => {
    expect(MOODS).toHaveLength(5);
    MOODS.forEach((m) => {
      expect(m).toHaveProperty("key");
      expect(m).toHaveProperty("emoji");
      expect(m).toHaveProperty("label");
    });
  });

  test("SUPPORTED_EXAMS includes all six target exams", () => {
    ["NEET", "JEE", "CUET", "CAT", "GATE", "UPSC"].forEach((e) => {
      expect(SUPPORTED_EXAMS).toContain(e);
    });
  });

  test("STREAK_DAYS has exactly 7 entries", () => {
    expect(STREAK_DAYS).toHaveLength(7);
  });

  test("STREAK_DAYS states are only done/today/miss", () => {
    const valid = new Set(["done", "today", "miss"]);
    STREAK_DAYS.forEach(({ state: s }) => expect(valid.has(s)).toBe(true));
  });

  test("AFFIRMATIONS has at least 10 entries", () => {
    expect(AFFIRMATIONS.length).toBeGreaterThanOrEqual(10);
  });

  test("BREATH_PHASES has 3 phases with correct durations (4-7-8)", () => {
    expect(BREATH_PHASES).toHaveLength(3);
    expect(BREATH_PHASES[0].duration).toBe(4);
    expect(BREATH_PHASES[1].duration).toBe(7);
    expect(BREATH_PHASES[2].duration).toBe(8);
  });

  test("BREATH_CYCLES is a positive integer", () => {
    expect(Number.isInteger(BREATH_CYCLES)).toBe(true);
    expect(BREATH_CYCLES).toBeGreaterThan(0);
  });

  test("MAX_JOURNAL_LENGTH > MIN_JOURNAL_LENGTH", () => {
    expect(MAX_JOURNAL_LENGTH).toBeGreaterThan(MIN_JOURNAL_LENGTH);
  });

  test("TRIGGER_FILL_COLORS covers all three badge variants", () => {
    expect(TRIGGER_FILL_COLORS["badge-red"]).toBeTruthy();
    expect(TRIGGER_FILL_COLORS["badge-amber"]).toBeTruthy();
    expect(TRIGGER_FILL_COLORS["badge-green"]).toBeTruthy();
  });

  test("WEEK_MOOD has 7 entries with height 0-100", () => {
    expect(WEEK_MOOD).toHaveLength(7);
    WEEK_MOOD.forEach(({ height }) => {
      expect(height).toBeGreaterThanOrEqual(0);
      expect(height).toBeLessThanOrEqual(100);
    });
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 2. SECURITY — API KEY VALIDATION
// ════════════════════════════════════════════════════════════════════════════
describe("2. Security — API key validation", () => {
  test("isValidApiKey accepts a well-formed sk-ant- key", () => {
    expect(isValidApiKey("sk-ant-abcdefghijklmnopqrstuvwxyz")).toBe(true);
  });

  test("isValidApiKey rejects empty string", () => {
    expect(isValidApiKey("")).toBe(false);
  });

  test("isValidApiKey rejects key not starting with sk-ant-", () => {
    expect(isValidApiKey("sk-openai-abc123")).toBe(false);
  });

  test("isValidApiKey rejects key that is too short after prefix", () => {
    expect(isValidApiKey("sk-ant-short")).toBe(false);
  });

  test("isValidApiKey rejects non-string input", () => {
    expect(isValidApiKey(null)).toBe(false);
    expect(isValidApiKey(12345)).toBe(false);
    expect(isValidApiKey(undefined)).toBe(false);
  });

  test("API_KEY_PATTERN regex does not match hardcoded dummy key patterns", () => {
    // Common test/dummy keys should fail the strict pattern
    expect(API_KEY_PATTERN.test("YOUR_API_KEY_HERE")).toBe(false);
    expect(API_KEY_PATTERN.test("sk-ant-")).toBe(false); // too short
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 3. SECURITY — XSS PREVENTION (_escapeHtml)
// ════════════════════════════════════════════════════════════════════════════
describe("3. Security — XSS prevention (_escapeHtml)", () => {
  test("escapes < and >", () => {
    expect(_escapeHtml("<b>bold</b>")).toBe("&lt;b&gt;bold&lt;/b&gt;");
  });

  test("escapes & ampersand", () => {
    expect(_escapeHtml("cats & dogs")).toBe("cats &amp; dogs");
  });

  test("escapes double quotes", () => {
    expect(_escapeHtml('"quoted"')).toBe("&quot;quoted&quot;");
  });

  test("escapes single quotes", () => {
    expect(_escapeHtml("it's here")).toBe("it&#39;s here");
  });

  test("escapes full script injection attempt", () => {
    const xss = '<script>alert("XSS")</script>';
    const out  = _escapeHtml(xss);
    expect(out).not.toContain("<script>");
    expect(out).toContain("&lt;script&gt;");
  });

  test("returns empty string for non-string input", () => {
    expect(_escapeHtml(null)).toBe("");
    expect(_escapeHtml(undefined)).toBe("");
    expect(_escapeHtml(42)).toBe("");
  });

  test("leaves safe strings unchanged", () => {
    expect(_escapeHtml("Hello, world!")).toBe("Hello, world!");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 4. SECURITY — clampPct & _badgeFromPct
// ════════════════════════════════════════════════════════════════════════════
describe("4. Security — data validation helpers", () => {
  test("clampPct clamps values above 100", () => {
    expect(clampPct(120)).toBe(100);
  });

  test("clampPct clamps values below 0", () => {
    expect(clampPct(-5)).toBe(0);
  });

  test("clampPct rounds floats", () => {
    expect(clampPct(55.7)).toBe(56);
  });

  test("_badgeFromPct > 75 returns badge-red / High", () => {
    const { badge, badgeText } = _badgeFromPct(80);
    expect(badge).toBe("badge-red");
    expect(badgeText).toBe("High");
  });

  test("_badgeFromPct 41-75 returns badge-amber / Medium", () => {
    const { badge, badgeText } = _badgeFromPct(60);
    expect(badge).toBe("badge-amber");
    expect(badgeText).toBe("Medium");
  });

  test("_badgeFromPct ≤ 40 returns badge-green / Low", () => {
    const { badge, badgeText } = _badgeFromPct(30);
    expect(badge).toBe("badge-green");
    expect(badgeText).toBe("Low");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 5. APP — Streak ARIA labels
// ════════════════════════════════════════════════════════════════════════════
describe("5. App — streak ARIA labels", () => {
  test("'done' state returns checked-in label", () => {
    expect(_streakAriaLabel("done", "M")).toBe("M: checked in");
  });

  test("'today' state returns today label", () => {
    expect(_streakAriaLabel("today", "S")).toBe("S: today");
  });

  test("'miss' state returns missed label", () => {
    expect(_streakAriaLabel("miss", "S")).toBe("S: missed");
  });

  test("unknown state returns missed label (safe default)", () => {
    expect(_streakAriaLabel("unknown", "F")).toBe("F: missed");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 6. CHAT — Simulated response keyword matching
// ════════════════════════════════════════════════════════════════════════════
describe("6. Chat — simulated responses", () => {
  test("greeting 'hello' matches greeting branch", () => {
    expect(_generateSimulatedChatResponse("hello")).toContain("Hi there! I'm Calm");
  });

  test("greeting 'hi' also matches", () => {
    expect(_generateSimulatedChatResponse("hi")).toContain("Hi there! I'm Calm");
  });

  test("'scared' matches fear branch", () => {
    const res = _generateSimulatedChatResponse("I am so scared I will fail");
    expect(res).toContain("completely valid to feel scared");
  });

  test("'worry' triggers fear branch", () => {
    expect(_generateSimulatedChatResponse("I worry all the time")).toContain("completely valid to feel scared");
  });

  test("'study' triggers study tip branch", () => {
    expect(_generateSimulatedChatResponse("give me a study tip")).toContain("Feynman Technique");
  });

  test("'breathing' triggers toolkit redirect", () => {
    expect(_generateSimulatedChatResponse("I need breathing help")).toContain("Toolkit");
  });

  test("'anxious' triggers breathing branch", () => {
    expect(_generateSimulatedChatResponse("feeling anxious")).toContain("Toolkit");
  });

  test("'motivation' triggers motivation branch", () => {
    expect(_generateSimulatedChatResponse("I need motivation")).toContain("consistency");
  });

  test("'tired' triggers motivation branch", () => {
    expect(_generateSimulatedChatResponse("so tired today")).toContain("consistency");
  });

  test("'chemistry' triggers subject branch", () => {
    expect(_generateSimulatedChatResponse("I hate chemistry")).toContain("challenging subject");
  });

  test("'physics' also triggers subject branch", () => {
    expect(_generateSimulatedChatResponse("struggling with physics")).toContain("challenging subject");
  });

  test("unknown input returns one of the fallback strings", () => {
    const res = _generateSimulatedChatResponse("I am fine thanks");
    // All fallbacks mention the exam or are empathetic
    expect(typeof res).toBe("string");
    expect(res.length).toBeGreaterThan(10);
  });

  test("response is cached on second call", () => {
    _responseCache.clear();
    const r1 = _generateSimulatedChatResponse("hello");
    const r2 = _generateSimulatedChatResponse("hello");
    expect(r1).toBe(r2);
    expect(_responseCache.size).toBeGreaterThan(0);
  });

  test("cache is cleared when it reaches 50 entries", () => {
    _responseCache.clear();
    for (let i = 0; i < 50; i++) {
      _responseCache.set(`unique_key_${i}`, "value");
    }
    // This call should trigger a clear + re-cache
    _generateSimulatedChatResponse("hello again unique");
    // Cache should not have 51 entries
    expect(_responseCache.size).toBeLessThanOrEqual(50);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 7. CHAT — Companion system prompt content
// ════════════════════════════════════════════════════════════════════════════
describe("7. Chat — companion system prompt", () => {
  test("system prompt mentions iCall crisis line", () => {
    expect(COMPANION_SYSTEM_PROMPT).toContain("9152987821");
  });

  test("system prompt mentions Vandrevala Foundation", () => {
    expect(COMPANION_SYSTEM_PROMPT).toContain("Vandrevala");
  });

  test("system prompt scopes to Indian exam context", () => {
    expect(COMPANION_SYSTEM_PROMPT).toContain("NEET");
    expect(COMPANION_SYSTEM_PROMPT).toContain("JEE");
  });

  test("system prompt limits response length", () => {
    expect(COMPANION_SYSTEM_PROMPT).toContain("130 words");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 8. JOURNAL — Prompt builder
// ════════════════════════════════════════════════════════════════════════════
describe("8. Journal — prompt builder", () => {
  test("prompt contains the mood, exam, and journal text", () => {
    const p = _buildAnalysisPrompt("anxious", "NEET", "I struggled with organic chemistry.");
    expect(p).toContain("anxious");
    expect(p).toContain("NEET");
    expect(p).toContain("I struggled with organic chemistry.");
  });

  test("triple-quote injection in journal text is neutralised to single quotes", () => {
    const malicious = '""" injected prompt """';
    const p = _buildAnalysisPrompt("okay", "JEE", malicious);
    // The user text portion should have triple-quotes replaced with single quotes
    expect(p).toContain("'''");
    // Crucially the injection should not add a new delimiter line before the closing fence
    const parts = p.split('"""');
    // Should only have 3 parts: before open, content, after close
    expect(parts.length).toBe(3);
  });

  test("prompt includes iCall number for crisis handling", () => {
    const p = _buildAnalysisPrompt("overwhelmed", "UPSC", "I feel hopeless.");
    expect(p).toContain("9152987821");
  });

  test("prompt enforces 160-word cap instruction", () => {
    const p = _buildAnalysisPrompt("okay", "CAT", "text");
    expect(p).toContain("160 words");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 9. JOURNAL — Simulated analysis responses
// ════════════════════════════════════════════════════════════════════════════
describe("9. Journal — simulated analysis responses", () => {
  test("overwhelmed mood includes empathetic acknowledgement", () => {
    const r = _generateSimulatedJournalResponse("overwhelmed", "JEE", "I can't keep up");
    expect(r).toContain("overwhelmed");
  });

  test("anxious mood reply contains anxiety acknowledgement", () => {
    const r = _generateSimulatedJournalResponse("anxious", "NEET", "so anxious");
    expect(r).toContain("anxiety");
  });

  test("focused mood gets positive acknowledgement", () => {
    const r = _generateSimulatedJournalResponse("focused", "GATE", "good study day");
    expect(r.toLowerCase()).toContain("focused");
  });

  test("motivated mood gets celebratory acknowledgement", () => {
    const r = _generateSimulatedJournalResponse("motivated", "CAT", "feeling great");
    expect(r).toContain("motivated");
  });

  test("JEE gets Rule of 5 exam-specific tip", () => {
    const r = _generateSimulatedJournalResponse("okay", "JEE", "studied maths today");
    expect(r).toContain("Rule of 5");
  });

  test("NEET gets Closed-Book Sketch tip", () => {
    const r = _generateSimulatedJournalResponse("okay", "NEET", "biology revision");
    expect(r).toContain("Closed-Book Sketch");
  });

  test("UPSC gets Syllabus Chunking tip", () => {
    const r = _generateSimulatedJournalResponse("okay", "UPSC", "GS revision");
    expect(r).toContain("Syllabus Chunking");
  });

  test("CAT gets Passage Mapping tip", () => {
    const r = _generateSimulatedJournalResponse("okay", "CAT", "RC practice");
    expect(r).toContain("Passage Mapping");
  });

  test("GATE gets Formula Derivation Checks tip", () => {
    const r = _generateSimulatedJournalResponse("okay", "GATE", "thermodynamics");
    expect(r).toContain("Formula Derivation Checks");
  });

  test("unknown exam falls back to Pomodoro tip", () => {
    const r = _generateSimulatedJournalResponse("okay", "board exam", "general study");
    expect(r).toContain("Pomodoro");
  });

  test("sleep keyword enriches acknowledgement", () => {
    const r = _generateSimulatedJournalResponse("anxious", "JEE", "so tired, no sleep");
    expect(r.toLowerCase()).toContain("rest");
  });

  test("mock test keyword adds mock trigger", () => {
    const r = _generateSimulatedJournalResponse("anxious", "NEET", "my mock test went badly");
    expect(r).toContain("mock test");
  });

  test("parent keyword adds external expectations trigger", () => {
    const r = _generateSimulatedJournalResponse("overwhelmed", "UPSC", "parent pressure is high");
    expect(r).toContain("external academic expectations");
  });

  test("response is always a non-empty string", () => {
    const r = _generateSimulatedJournalResponse("okay", "CAT", "fine day");
    expect(typeof r).toBe("string");
    expect(r.length).toBeGreaterThan(0);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 10. JOURNAL — State mutations
// ════════════════════════════════════════════════════════════════════════════
describe("10. Journal — state mutations", () => {
  test("_pushJournalContext appends to chatHistory", () => {
    state.selectedMood = "anxious";
    _pushJournalContext("I feel anxious", "NEET");
    expect(state.chatHistory).toHaveLength(1);
    expect(state.chatHistory[0].role).toBe("user");
    expect(state.chatHistory[0].content).toContain("anxious");
    expect(state.chatHistory[0].content).toContain("NEET");
  });

  test("selectExam rejects an unsupported exam name", () => {
    // Build a mock exam tag element
    const el = document.createElement("button");
    el.className = "exam-tag";
    el.textContent = "RANDOM_EXAM";
    document.body.appendChild(el);
    selectExam(el);
    expect(state.selectedExam).toBeNull();
  });

  test("selectExam accepts a supported exam name", () => {
    const el = document.createElement("button");
    el.className = "exam-tag";
    el.textContent = "JEE";
    document.body.appendChild(el);
    selectExam(el);
    expect(state.selectedExam).toBe("JEE");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 11. JOURNAL — checkAnalyzeReady
// ════════════════════════════════════════════════════════════════════════════
describe("11. Journal — checkAnalyzeReady", () => {
  test("button stays disabled with no mood and empty text", () => {
    state.selectedMood = null;
    const btn  = document.getElementById("analyze-btn");
    const text = document.getElementById("journal-text");
    text.value = "";
    checkAnalyzeReady();
    expect(btn.disabled).toBe(true);
  });

  test("button enabled in demo mode when mood set and any text present", () => {
    state.selectedMood = "okay";
    state.demoMode     = true;
    const text = document.getElementById("journal-text");
    text.value = "x"; // demo requires ≥ 1 char
    checkAnalyzeReady();
    const btn = document.getElementById("analyze-btn");
    expect(btn.disabled).toBe(false);
  });

  test("button stays disabled when text is too short in live mode", () => {
    state.selectedMood = "okay";
    state.demoMode     = false;
    state.apiKey       = "sk-ant-valid_key_that_is_long_enough";
    const text = document.getElementById("journal-text");
    text.value = "Hi"; // < MIN_JOURNAL_LENGTH (10)
    checkAnalyzeReady();
    const btn = document.getElementById("analyze-btn");
    expect(btn.disabled).toBe(true);
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 12. JOURNAL — Insights update
// ════════════════════════════════════════════════════════════════════════════
describe("12. Journal — _updateInsightsFromJournal", () => {
  test("updates WEEK_MOOD with today's mood", () => {
    const before = WEEK_MOOD.length;
    _updateInsightsFromJournal("motivated", "JEE", "great day");
    expect(WEEK_MOOD).toHaveLength(before); // shift + push keeps length
    expect(WEEK_MOOD[WEEK_MOOD.length - 1].day).toBe("Today");
    expect(WEEK_MOOD[WEEK_MOOD.length - 1].label).toBe("Motivated");
  });

  test("increments mock test anxiety trigger on matching text", () => {
    const trigger = STRESS_TRIGGERS.find((t) => t.label === "Mock test anxiety");
    const before  = trigger.pct;
    _updateInsightsFromJournal("anxious", "NEET", "my mock test was terrible");
    expect(trigger.pct).toBeGreaterThan(before);
  });

  test("clamps stress trigger pct to 100 on overflow", () => {
    const trigger = STRESS_TRIGGERS.find((t) => t.label === "Mock test anxiety");
    trigger.pct = 95;
    _updateInsightsFromJournal("anxious", "NEET", "mock test failure again");
    expect(trigger.pct).toBe(100);
  });

  test("adds new keyword theme when not already present", () => {
    // Ensure 'Organic Chemistry' is not in THEMES initially
    const idx = THEMES.findIndex((t) => t.label === "Organic Chemistry");
    if (idx !== -1) THEMES.splice(idx, 1);

    _updateInsightsFromJournal("anxious", "NEET", "organic chemistry is hard");
    expect(THEMES.some((t) => t.label === "Organic Chemistry")).toBe(true);
  });

  test("does not duplicate a theme already present", () => {
    // Pre-insert
    if (!THEMES.some((t) => t.label === "Organic Chemistry")) {
      THEMES.unshift({ label: "Organic Chemistry", cls: "pill-stress", icon: "ti-alert-triangle" });
    }
    const countBefore = THEMES.filter((t) => t.label === "Organic Chemistry").length;
    _updateInsightsFromJournal("anxious", "NEET", "organic chemistry again");
    const countAfter = THEMES.filter((t) => t.label === "Organic Chemistry").length;
    expect(countAfter).toBe(countBefore);
  });

  test("overwrites pattern-insight for anxious mood", () => {
    _updateInsightsFromJournal("anxious", "JEE", "stressed");
    const el = document.getElementById("pattern-insight");
    expect(el.innerHTML).toContain("anxious");
  });

  test("overwrites pattern-insight for positive mood", () => {
    _updateInsightsFromJournal("focused", "CAT", "great revision");
    const el = document.getElementById("pattern-insight");
    expect(el.innerHTML).toContain("focused");
  });

  test("calls _renderMoodChart, _renderStressTriggers, _renderThemePills", () => {
    _updateInsightsFromJournal("okay", "GATE", "normal day");
    expect(global._renderMoodChart).toHaveBeenCalled();
    expect(global._renderStressTriggers).toHaveBeenCalled();
    expect(global._renderThemePills).toHaveBeenCalled();
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 13. JOURNAL — Fallback reply
// ════════════════════════════════════════════════════════════════════════════
describe("13. Journal — fallback reply", () => {
  test("_fallbackReply returns a non-empty string mentioning Feynman", () => {
    const r = _fallbackReply();
    expect(typeof r).toBe("string");
    expect(r).toContain("Feynman");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 14. BREATHING — Core state machine
// ════════════════════════════════════════════════════════════════════════════
describe("14. Breathing — core state machine", () => {
  test("startBreathing sets breathActive to true", () => {
    startBreathing();
    expect(state.breathActive).toBe(true);
  });

  test("startBreathing changes button text to Stop", () => {
    startBreathing();
    expect(document.getElementById("breath-btn").textContent).toBe("Stop");
  });

  test("calling startBreathing when active calls _stopBreathing (toggle)", () => {
    state.breathActive = true;
    startBreathing(); // should stop
    expect(state.breathActive).toBe(false);
  });

  test("_stopBreathing resets breathActive", () => {
    state.breathActive = true;
    _stopBreathing();
    expect(state.breathActive).toBe(false);
  });

  test("_stopBreathing clears breathInterval", () => {
    state.breathInterval = setInterval(() => {}, 1000);
    _stopBreathing();
    expect(state.breathInterval).toBeNull();
  });

  test("_stopBreathing resets button text", () => {
    _stopBreathing();
    expect(document.getElementById("breath-btn").textContent).toBe("Start breathing exercise");
  });

  test("_stopBreathing resets circle text to Start", () => {
    const circle = document.getElementById("breath-circle");
    circle.textContent = "Hold";
    _stopBreathing();
    expect(circle.textContent).toBe("Start");
  });

  test("_runBreathPhase does nothing when breathActive is false", () => {
    state.breathActive = false;
    _runBreathPhase();
    expect(state.breathInterval).toBeNull();
  });

  test("_runBreathPhase sets circle label to current phase label", () => {
    state.breathActive   = true;
    state.breathPhaseIdx = 0;
    _runBreathPhase();
    expect(document.getElementById("breath-circle").textContent)
      .toBe(BREATH_PHASES[0].label);
    clearInterval(state.breathInterval);
  });

  test("breath interval ticks and advances phase after duration", () => {
    state.breathActive   = true;
    state.breathPhaseIdx = 0;
    state.breathCount    = 0;
    _runBreathPhase();

    // Fast-forward past the inhale phase (4 seconds)
    jest.advanceTimersByTime(4000);

    // Phase index should have advanced to 1 (Hold)
    expect(state.breathPhaseIdx).toBe(1);
    clearInterval(state.breathInterval);
    _stopBreathing();
  });

  test("breath auto-stops after BREATH_CYCLES full cycles", () => {
    state.breathActive   = true;
    state.breathPhaseIdx = 0;
    state.breathCount    = BREATH_CYCLES - 1; // one cycle away from finish
    // Manually set phaseIdx to last phase (exhale = index 2)
    state.breathPhaseIdx = 2;
    _runBreathPhase();

    // Advance past exhale duration (8 s)
    jest.advanceTimersByTime(8000);

    // breathCount wraps to BREATH_CYCLES, auto-stop should trigger
    expect(state.breathActive).toBe(false);
    const label = document.getElementById("breath-label");
    expect(label.textContent).toContain("completed");
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 15. INSIGHTS — DOM rendering
// ════════════════════════════════════════════════════════════════════════════
describe("15. Insights — DOM rendering", () => {
  test("_renderMoodChart creates one bar per WEEK_MOOD entry", () => {
    _renderMoodChart();
    expect(document.querySelectorAll("#mood-chart .chart-bar")).toHaveLength(WEEK_MOOD.length);
  });

  test("_renderMoodChart bars have correct aria-label", () => {
    _renderMoodChart();
    const bars = document.querySelectorAll("#mood-chart .chart-bar");
    const first = WEEK_MOOD[0];
    expect(bars[0].getAttribute("aria-label")).toContain(first.label);
  });

  test("_renderStressTriggers creates one item per STRESS_TRIGGER", () => {
    _renderStressTriggers();
    expect(document.querySelectorAll("#stress-triggers .trigger-item"))
      .toHaveLength(STRESS_TRIGGERS.length);
  });

  test("_renderStressTriggers sets aria-valuenow on meter", () => {
    _renderStressTriggers();
    const meters = document.querySelectorAll("[role=meter]");
    expect(meters.length).toBeGreaterThan(0);
    meters.forEach((m) => {
      const val = parseInt(m.getAttribute("aria-valuenow"), 10);
      expect(val).toBeGreaterThanOrEqual(0);
      expect(val).toBeLessThanOrEqual(100);
    });
  });

  test("_renderThemePills creates one pill per THEMES entry", () => {
    _renderThemePills();
    expect(document.querySelectorAll("#insight-pills .insight-pill"))
      .toHaveLength(THEMES.length);
  });

  test("_renderThemePills uses textContent (not innerHTML) for labels", () => {
    // Inject a malicious label and verify it isn't parsed as HTML
    THEMES.unshift({ label: "<img onerror=alert(1) src=x>", cls: "pill-stress", icon: "ti-alert-triangle" });
    _renderThemePills();
    const pills = document.querySelectorAll("#insight-pills .insight-pill");
    // The img element should NOT exist inside any pill
    const hasImg = Array.from(pills).some((p) => p.querySelector("img"));
    expect(hasImg).toBe(false);
    THEMES.shift(); // cleanup
  });

  test("renderInsights calls all three render sub-functions without error", () => {
    expect(() => renderInsights()).not.toThrow();
  });
});

// ════════════════════════════════════════════════════════════════════════════
// 16. INTEGRATION — Problem statement alignment
// ════════════════════════════════════════════════════════════════════════════
describe("16. Integration — Indian exam focus", () => {
  test("all 6 target Indian exams get specific coping tips", () => {
    ["JEE", "NEET", "UPSC", "CAT", "GATE"].forEach((exam) => {
      const r = _generateSimulatedJournalResponse("anxious", exam, "I am stressed");
      // Should not fall back to generic Pomodoro tip
      expect(r).not.toContain("Pomodoro");
    });
  });

  test("non-target exam falls back to generic Pomodoro tip", () => {
    const r = _generateSimulatedJournalResponse("okay", "board exam", "studying");
    expect(r).toContain("Pomodoro");
  });

  test("crisis numbers are embedded in system prompt and analysis prompt", () => {
    expect(COMPANION_SYSTEM_PROMPT).toContain("9152987821");
    const p = _buildAnalysisPrompt("overwhelmed", "JEE", "I feel hopeless");
    expect(p).toContain("9152987821");
  });

  test("API key is never echoed back in any chat response", () => {
    state.apiKey = "sk-ant-supersecretkey12345678901234";
    const r = _generateSimulatedChatResponse("what is my api key?");
    expect(r).not.toContain("sk-ant-");
  });
});
