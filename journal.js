// js/journal.js — Mood selection, exam tagging, and AI journal analysis
"use strict";

// ── Mood selection ────────────────────────────────────────────────────────────
/**
 * Marks the clicked mood button as selected and stores the mood in state.
 * Clears any previously selected button first.
 * @param {HTMLElement} el - The mood button element that was clicked
 */
function selectMood(el) {
  document.querySelectorAll(".mood-btn").forEach((b) => b.classList.remove("selected"));
  el.classList.add("selected");
  state.selectedMood = el.dataset.mood;
  checkAnalyzeReady();
}

// ── Exam tag selection ────────────────────────────────────────────────────────
/**
 * Marks the clicked exam tag as selected and stores the exam name in state.
 * @param {HTMLElement} el - The exam tag element that was clicked
 */
function selectExam(el) {
  document.querySelectorAll(".exam-tag").forEach((t) => t.classList.remove("selected"));
  el.classList.add("selected");
  // Validate against the supported exam list to prevent arbitrary input
  const name = el.textContent.trim();
  state.selectedExam = SUPPORTED_EXAMS.includes(name) ? name : null;
}

// ── Enable/disable analyze button ────────────────────────────────────────────
/**
 * Enables the Analyze button only when a mood is selected and the journal
 * entry meets the minimum length requirement.
 */
function checkAnalyzeReady() {
  const textEl = document.getElementById("journal-text");
  const btn    = document.getElementById("analyze-btn");
  if (!textEl || !btn) return;

  const length    = textEl.value.trim().length;
  const minLength = state.demoMode ? 1 : MIN_JOURNAL_LENGTH;
  btn.disabled    = !(state.selectedMood && length >= minLength);
}

// ── AI journal analysis ───────────────────────────────────────────────────────
/**
 * Analyses the current journal entry via AI (or demo simulation).
 * On success: updates insights, switches to companion tab, injects AI reply.
 * @returns {Promise<void>}
 */
async function analyzeJournal() {
  const textEl = document.getElementById("journal-text");
  if (!textEl || !state.selectedMood) return;

  // Enforce max journal length before sending
  const text = textEl.value.trim().slice(0, MAX_JOURNAL_LENGTH);
  if (!text) return;

  const btn  = document.getElementById("analyze-btn");
  if (btn) {
    btn.disabled  = true;
    btn.innerHTML = '<i class="ti ti-loader" aria-hidden="true"></i> Analysing your entry…';
  }

  const exam = (state.selectedExam && SUPPORTED_EXAMS.includes(state.selectedExam))
    ? state.selectedExam
    : "board exam";

  if (state.demoMode || !state.apiKey) {
    await _runDemoAnalysis(text, exam, btn);
    return;
  }

  await _runLiveAnalysis(text, exam, btn);
}

/**
 * Demo-mode journal analysis with a simulated delay.
 * @param {string} text
 * @param {string} exam
 * @param {HTMLElement|null} btn
 */
async function _runDemoAnalysis(text, exam, btn) {
  await new Promise((resolve) => setTimeout(resolve, 1500));

  const reply = _generateSimulatedJournalResponse(state.selectedMood, exam, text);
  _pushJournalContext(text, exam);
  _updateInsightsFromJournal(state.selectedMood, exam, text);

  switchTab("companion");
  injectAIResponse(reply);

  _resetAnalyzeBtn(btn);
  showToast("AI analysis complete (Demo Mode) ✓");
}

/**
 * Live-mode journal analysis using the Anthropic API.
 * Falls back to simulated response on error.
 * @param {string} text
 * @param {string} exam
 * @param {HTMLElement|null} btn
 */
async function _runLiveAnalysis(text, exam, btn) {
  const prompt = _buildAnalysisPrompt(state.selectedMood, exam, text);

  try {
    const response = await fetch(API_URL, {
      method:  "POST",
      headers: {
        "Content-Type":    "application/json",
        "x-api-key":       state.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model:      API_MODEL,
        max_tokens: 450,
        messages:   [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) throw new Error(`API error ${response.status}`);

    const data  = await response.json();
    const reply =
      data.content && data.content[0] ? data.content[0].text : _fallbackReply();

    _pushJournalContext(text, exam);
    _updateInsightsFromJournal(state.selectedMood, exam, text);
    switchTab("companion");
    injectAIResponse(reply);
  } catch (err) {
    console.error("Journal analysis error:", err);
    await new Promise((resolve) => setTimeout(resolve, 800));
    const reply = _generateSimulatedJournalResponse(state.selectedMood, exam, text);
    switchTab("companion");
    injectAIResponse(reply);
  } finally {
    _resetAnalyzeBtn(btn);
  }
}

/**
 * Pushes the journal entry as a user context message into chatHistory.
 * @param {string} text
 * @param {string} exam
 */
function _pushJournalContext(text, exam) {
  state.chatHistory.push({
    role:    "user",
    content: `[Journal entry — mood: ${state.selectedMood}, exam: ${exam}] ${text}`,
  });
}

/**
 * Resets the analyse button to its default state.
 * @param {HTMLElement|null} btn
 */
function _resetAnalyzeBtn(btn) {
  if (!btn) return;
  btn.disabled  = false;
  btn.innerHTML = '<i class="ti ti-sparkles" aria-hidden="true"></i> Analyse &amp; get support';
}

// ── Prompt builder ────────────────────────────────────────────────────────────
/**
 * Builds the structured AI analysis prompt from journal inputs.
 * Text is sandwiched in triple-quote delimiters to prevent prompt injection.
 * @param {string} mood
 * @param {string} exam
 * @param {string} text - Already length-capped journal entry
 * @returns {string}
 */
function _buildAnalysisPrompt(mood, exam, text) {
  // Strip any triple-quote sequences from text to prevent delimiter escape
  const safeText = text.replace(/"""/g, "'''");
  return `You are Calm, a compassionate mental wellness companion for Indian students
preparing for high-stakes exams (NEET, JEE, CUET, CAT, GATE, UPSC).

A student has submitted a journal entry. Please respond with:
1. Empathetic acknowledgement of their feelings (2-3 sentences — warm, not preachy)
2. One or two specific stress triggers you noticed in their entry
3. ONE practical, exam-specific coping strategy they can use today
4. A short motivational close tailored to their exam (1 sentence)

Rules:
- Keep total response under 160 words
- Never be falsely cheerful or dismissive
- Be grounded, real, and human
- If you detect serious distress or hopelessness, gently suggest professional help
  (iCall: 9152987821)

Student's current mood: ${mood}
Exam preparing for: ${exam}
Journal entry:
"""
${safeText}
"""`;
}

/** @returns {string} Generic fallback reply when API is unreachable */
function _fallbackReply() {
  return (
    "I hear you. The pressure of exam preparation can feel immense, especially when " +
    "revision isn't sticking the way you hope. That frustration is completely valid — " +
    "it doesn't mean you're not capable.\n\n" +
    "Try the Feynman technique: explain the topic out loud as if teaching a friend. " +
    "It often reveals exactly where the gap is and helps cement the concept.\n\n" +
    "You're still in this journey, and that matters more than today's setback."
  );
}

// ── Simulated AI Helpers ─────────────────────────────────────────────────────
/**
 * Generates a fully structured simulated journal analysis response.
 * Matches mood, detected keywords, exam type, and produces a 4-part reply.
 * @param {string} mood
 * @param {string} exam
 * @param {string} text
 * @returns {string}
 */
function _generateSimulatedJournalResponse(mood, exam, text) {
  const lower = text.toLowerCase();

  // 1. Empathetic acknowledgement
  const ackMap = {
    overwhelmed: `I hear you. Preparing for high-stakes exams like ${exam} can feel incredibly daunting, and it is completely natural to feel overwhelmed.`,
    anxious:     `It sounds like you're carrying a lot of anxiety right now. Preparing for ${exam} puts so much pressure on you, and that flutter in your chest is a very human response to caring so deeply about your path.`,
    focused:     `That focused momentum is wonderful! You're in a great mental flow for your ${exam} preparation. Let's make sure we direct that energy sustainably.`,
    motivated:   `I love seeing this motivated energy! That inner drive is exactly what carries you through the toughest study blocks of ${exam}.`,
    okay:        `Thank you for checking in. Having a steady, calm day in your ${exam} preparation is a quiet victory.`,
  };
  let ack = ackMap[mood] || ackMap.okay;

  if (/\b(sleep|tired|exhausted)\b/.test(lower)) {
    ack += " I can also sense how physically exhausted you are. Rest is a biological requirement for your brain to store what you revised.";
  }

  // 2. Stress triggers
  const triggers = [];
  if (/\b(mock|test|score|marks)\b/.test(lower))              triggers.push("mock test score evaluation");
  if (/\b(chemistry|physics|math|biology|syllabus|backlog)\b/.test(lower)) triggers.push("syllabus retention and subject complexity");
  if (/\b(time|hours|schedule|late)\b/.test(lower))           triggers.push("time pressure and daily pacing");
  if (/\b(parent|family|expect|peer)\b/.test(lower))          triggers.push("external academic expectations");
  if (triggers.length === 0) triggers.push("revision volume anxiety");

  const triggerStr = `I noticed some stress triggers in your entry around **${triggers.join(" and ")}**.`;

  // 3. Exam-specific coping strategy
  const tipMap = {
    JEE:  "Since JEE relies heavily on active problem-solving, try the **'Rule of 5'**: pick exactly 5 high-yield physics or maths questions, set a 30-minute timer, and tackle just those with books closed. Focus on your logical approach, not just the final answer.",
    NEET: "For NEET, where biology active-recall is crucial, try the **Closed-Book Sketch**: shut your textbooks and draw a biological process or list tissue functions from memory. Use a coloured pen to fill in what you forgot.",
    UPSC: "With the vast UPSC syllabus, try **Syllabus Chunking**: convert your current topic into 3 micro-questions (e.g., 'What are its key historical dimensions?'). Answering questions rather than passively reading boosts retention.",
    CAT:  "For CAT, try **Passage Mapping**: read a tough editorial, then write a 1-sentence summary in under 10 words. It trains fast, high-accuracy comprehension.",
    GATE: "Since GATE evaluates deep conceptual principles, use **Formula Derivation Checks**: write down the 2 basic physical assumptions behind a formula. Understanding the 'why' makes memory effortless.",
  };
  const tip = tipMap[exam] || "Try the **25/5 Pomodoro method**: study with high focus for 25 minutes, then stand up and walk away for 5 minutes. It resets your cognitive clock and prevents brain fatigue.";

  // 4. Motivational close
  const closeMap = {
    JEE:  "Every equation you analyse today is shaping your analytical power. Keep going!",
    NEET: "Every topic you master is a step closer to wearing that white coat. Trust your efforts.",
    UPSC: "The depth of character you are building through this preparation is what will make you an excellent leader.",
    CAT:  "Your analytical instincts are sharpening every single day. Trust your progress!",
    GATE: "You are laying down the foundation of robust engineering expertise. Keep building!",
  };
  const close = closeMap[exam] || "Your steady effort today is a direct investment in your dreams. You are fully capable.";

  return `${ack}\n\n${triggerStr}\n\n${tip}\n\n${close}`;
}

/**
 * Updates the Insights panel dynamically after a journal submission.
 * Mutates WEEK_MOOD, STRESS_TRIGGERS, and THEMES arrays in place,
 * then re-renders their respective UI sections.
 * @param {string} mood
 * @param {string} exam
 * @param {string} text
 */
function _updateInsightsFromJournal(mood, exam, text) {
  const lower = text.toLowerCase();

  // 1. Mood chart — append today's entry
  const heightMap = { motivated: 90, focused: 75, okay: 60, anxious: 45, overwhelmed: 30 };
  const colorMap  = { motivated: "#1D9E75", focused: "#5DCAA5", okay: "#5DCAA5", anxious: "#AFA9EC", overwhelmed: "#F09595" };
  const labelMap  = { motivated: "Motivated", focused: "Focused", okay: "Okay", anxious: "Anxious", overwhelmed: "Overwhelmed" };

  WEEK_MOOD.shift();
  WEEK_MOOD.push({
    day:    "Today",
    height: heightMap[mood]  || 50,
    color:  colorMap[mood]   || "#5DCAA5",
    label:  labelMap[mood]   || "Checked In",
  });
  if (typeof _renderMoodChart === "function") _renderMoodChart();

  // 2. Stress triggers — increment relevant triggers using shared helper
  const triggerUpdates = [
    { pattern: /\b(mock|test|score|mark)\b/, label: "Mock test anxiety",  delta: 12 },
    { pattern: /\b(sleep|tired|night|insomnia)\b/, label: "Sleep quality", delta: 25 },
    { pattern: /\b(time|hours|schedule|late|backlog)\b/, label: "Time pressure", delta: 15 },
  ];
  triggerUpdates.forEach(({ pattern, label, delta }) => {
    if (!pattern.test(lower)) return;
    const t = STRESS_TRIGGERS.find((x) => x.label === label);
    if (!t) return;
    t.pct = clampPct(t.pct + delta);
    const { badge, badgeText } = _badgeFromPct(t.pct);
    t.badge     = badge;
    t.badgeText = badgeText;
  });
  if (typeof _renderStressTriggers === "function") _renderStressTriggers();

  // 3. Themes — inject newly detected keywords (max 8, deduped)
  const keywordThemes = [
    { key: "organic",  label: "Organic Chemistry",    cls: "pill-stress", icon: "ti-alert-triangle" },
    { key: "physics",  label: "Physics Numericals",   cls: "pill-stress", icon: "ti-alert-triangle" },
    { key: "parent",   label: "Family expectations",  cls: "pill-mood",   icon: "ti-heart" },
    { key: "backlog",  label: "Syllabus Backlog",      cls: "pill-focus",  icon: "ti-clock" },
    { key: "revision", label: "Revision scheduling",  cls: "pill-focus",  icon: "ti-clock" },
  ];
  keywordThemes.forEach((kw) => {
    if (!lower.includes(kw.key)) return;
    if (THEMES.some((t) => t.label.toLowerCase() === kw.label.toLowerCase())) return;
    THEMES.unshift({ label: kw.label, cls: kw.cls, icon: kw.icon });
    if (THEMES.length > 8) THEMES.pop();
  });
  if (typeof _renderThemePills === "function") _renderThemePills();

  // 4. Pattern insight card
  const el = document.getElementById("pattern-insight");
  if (!el) return;
  if (mood === "overwhelmed" || mood === "anxious") {
    el.innerHTML =
      `We noticed you're feeling <strong>${mood}</strong> preparing for your <strong>${exam}</strong>. ` +
      "Your journal highlights study-retention stress. Try taking a 5-minute breathing exercise in the Toolkit before your next session.";
  } else {
    el.innerHTML =
      `Fantastic check-in! Maintaining a <strong>${mood}</strong> mindset is a strong advantage for your <strong>${exam}</strong>. ` +
      "Keep up this momentum, and remember to schedule short walks to sustain your energy levels.";
  }
}

if (typeof module !== "undefined") {
  module.exports = {
    selectMood,
    selectExam,
    checkAnalyzeReady,
    analyzeJournal,
    _buildAnalysisPrompt,
    _generateSimulatedJournalResponse,
    _updateInsightsFromJournal,
    _fallbackReply,
    _pushJournalContext,
  };
}
