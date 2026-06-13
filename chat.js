// js/chat.js — AI Companion chat (multi-turn, context-aware)
"use strict";

/**
 * System prompt for the Calm AI companion.
 * Strictly scoped to Indian exam students to maximise problem-statement alignment.
 * @constant {string}
 */
const COMPANION_SYSTEM_PROMPT = `You are Calm, a compassionate mental wellness companion
designed specifically for Indian students preparing for high-stakes board exams
(NEET, JEE, CUET, CAT, GATE, UPSC).

Your core principles:
- Always acknowledge feelings before offering advice
- Be warm and real — never falsely cheerful or dismissive
- Give practical, exam-specific, actionable suggestions
- Keep responses under 130 words unless the student clearly needs more
- If a student expresses severe distress, hopelessness, or thoughts of self-harm,
  gently but clearly encourage them to call iCall (9152987821) or
  Vandrevala Foundation (1860-2662-345) and do not attempt to handle it alone
- You remember context from earlier in the conversation — use it naturally
- End responses with a sense of possibility or a gentle forward-looking note`;

/** @type {number|null} Debounce timer handle for chat send */
let _sendDebounce = null;

/**
 * Sends the current chat input to the AI companion (or demo simulator).
 * Debounced to prevent double-sends on rapid clicks.
 * Guards against empty input and disables the button during the request.
 * @returns {Promise<void>}
 */
async function sendChat() {
  // Debounce: ignore rapid duplicate calls within 300 ms
  if (_sendDebounce) return;
  _sendDebounce = setTimeout(() => { _sendDebounce = null; }, 300);

  const input   = document.getElementById("chat-input");
  const sendBtn = document.getElementById("chat-send-btn");
  const rawText = input ? input.value : "";
  const text    = rawText.trim().slice(0, MAX_JOURNAL_LENGTH); // enforce length cap
  if (!text) return;

  input.value = "";
  if (sendBtn) sendBtn.disabled = true;

  _addUserMessage(text);
  state.chatHistory.push({ role: "user", content: text });
  _addLoadingDots();

  if (state.demoMode || !state.apiKey) {
    await _handleDemoChat(text, sendBtn);
    return;
  }

  await _handleLiveChat(text, sendBtn);
}

/**
 * Handles demo mode chat: generates a simulated response after a short delay.
 * @param {string} text - Sanitised user input
 * @param {HTMLElement|null} sendBtn
 */
async function _handleDemoChat(text, sendBtn) {
  await new Promise((resolve) =>
    setTimeout(resolve, 1000 + Math.random() * 800)
  );
  _removeLoadingDots();
  const reply = _generateSimulatedChatResponse(text);
  _addAIMessage(reply);
  state.chatHistory.push({ role: "assistant", content: reply });
  if (sendBtn) sendBtn.disabled = false;
  const inp = document.getElementById("chat-input");
  if (inp) inp.focus();
}

/**
 * Handles live-mode chat: calls the Anthropic API with conversation history.
 * Falls back to simulated response on network/API error.
 * @param {string} text - Sanitised user input
 * @param {HTMLElement|null} sendBtn
 */
async function _handleLiveChat(text, sendBtn) {
  try {
    // Send only the last CHAT_HISTORY_LIMIT messages to stay within token budget
    const messages = state.chatHistory.slice(-CHAT_HISTORY_LIMIT);

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": state.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model:      API_MODEL,
        max_tokens: 400,
        system:     COMPANION_SYSTEM_PROMPT,
        messages,
      }),
    });

    if (!response.ok) {
      throw new Error(`API error ${response.status}`);
    }

    const data  = await response.json();
    _removeLoadingDots();

    const reply =
      data.content && data.content[0]
        ? data.content[0].text
        : "I'm here with you. Would you like to try a quick breathing exercise together?";

    _addAIMessage(reply);
    state.chatHistory.push({ role: "assistant", content: reply });
  } catch (err) {
    console.error("Chat error:", err);
    _removeLoadingDots();
    const reply = _generateSimulatedChatResponse(text);
    _addAIMessage(reply);
    state.chatHistory.push({ role: "assistant", content: reply });
  } finally {
    if (sendBtn) sendBtn.disabled = false;
    const inp = document.getElementById("chat-input");
    if (inp) inp.focus();
  }
}

// ── Simulated AI Helpers ─────────────────────────────────────────────────────

/** @type {Map<string, string>} Simple keyword→response cache for demo mode */
const _responseCache = new Map();

/**
 * Generates a keyword-matched simulated chat response for demo / offline mode.
 * Results are cached by the first matched keyword to avoid redundant work.
 * @param {string} text - Raw user message
 * @returns {string} Simulated assistant reply
 */
function _generateSimulatedChatResponse(text) {
  const lower = text.toLowerCase();
  const exam  = state.selectedExam || "your exam";

  // Check cache first
  if (_responseCache.has(lower)) return _responseCache.get(lower);

  let reply;

  if (/\b(hello|hi|hey)\b/.test(lower)) {
    reply = "Hi there! I'm Calm. I'm right here with you. How is your study session going today? Tell me what's on your mind or how I can support you.";
  } else if (/\b(scared|fail|fear|worry|worried)\b/.test(lower)) {
    reply =
      `It is completely valid to feel scared. The stakes for ${exam} feel incredibly high, ` +
      "and your mind can wander to worst-case scenarios. But remember: an exam is just an " +
      "evaluation on a single day — it doesn't define your entire future, your worth, or your intelligence.\n\n" +
      "Take a slow, deep breath. We can only control the next hour. What is one small, manageable topic you can look at next?";
  } else if (/\b(tip|study|how to|strategy|strategies)\b/.test(lower)) {
    reply = "Here is a quick, high-yield study tip: Try the **Feynman Technique**. Pick a concept you just revised, and explain it out loud as if you are teaching it to a 10-year-old. Wherever you hesitate or need to look at your notes, that's your exact revision gap! It works wonders.";
  } else if (/\b(breath|breathing|calm|anxious|anxiety)\b/.test(lower)) {
    reply = "Guided breathing is a fantastic way to reset. I highly recommend trying our **4-7-8 Breathing Exercise** in the **Toolkit** tab! It takes just 1 minute and physically lowers your heart rate. Give it a go, and I'll be right here when you return.";
  } else if (/\b(motivation|motivate|affirmation|tired|exhausted)\b/.test(lower)) {
    reply = "Remember: consistency doesn't mean studying 14 hours every single day without fail. Consistency is sitting down and doing 2 hours even when you feel tired, or choosing to rest today so you can study stronger tomorrow. You have overcome tough subjects before, and you're growing smarter with every hour.";
  } else if (/\b(chemistry|physics|math|biology|maths)\b/.test(lower)) {
    reply =
      "A challenging subject can really slow down your momentum. Try breaking it down: " +
      `focus on mastering just one formula or one chemical mechanism first, rather than the entire chapter. ` +
      `Which specific topic in ${exam} is giving you the hardest time today?`;
  } else {
    const fallbacks = [
      `I hear you. Preparing for ${exam} is a marathon, not a sprint. It's completely okay if you're not at 100% today. What's the biggest study block you're facing right now?`,
      "That is a lot to handle. Remember that you are more than your study schedule. Have you taken a break to stretch or drink water in the last couple of hours?",
      "I appreciate you sharing that with me. It is completely normal to feel this way. Would you like me to share a quick study-break activity, or shall we just chat about it?",
      `You're working incredibly hard for ${exam}, even when it feels like progress is slow. Take a gentle breath. You are building resilience every day.`,
    ];
    reply = fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }

  // Cache up to 50 entries; clear oldest when full
  if (_responseCache.size >= 50) _responseCache.clear();
  _responseCache.set(lower, reply);
  return reply;
}

/**
 * Injects an AI response message into the chat panel.
 * Called from journal.js after a journal analysis completes.
 * @param {string} text - AI response text (may contain newlines)
 */
function injectAIResponse(text) {
  _addAIMessage(text);
  state.chatHistory.push({ role: "assistant", content: text });
}

// ── DOM helpers ───────────────────────────────────────────────────────────────

/**
 * Appends an AI bubble to the chat panel.
 * Uses textContent / createTextNode paths to avoid innerHTML injection risks.
 * @param {string} text
 */
function _addAIMessage(text) {
  const msgs = document.getElementById("chat-messages");
  if (!msgs) return;
  const div     = document.createElement("div");
  div.className = "bubble-row";
  div.innerHTML = `<div class="ai-avatar" aria-hidden="true">C</div>`;

  const bubble = document.createElement("div");
  bubble.className = "ai-bubble";
  // Use innerHTML only for the sanitised/escaped content + line-break conversion
  bubble.innerHTML = _escapeHtml(text).replace(/\n/g, "<br>");
  div.appendChild(bubble);

  msgs.appendChild(div);
  _scrollToBottom(msgs);
}

/**
 * Appends a user bubble to the chat panel.
 * @param {string} text
 */
function _addUserMessage(text) {
  const msgs = document.getElementById("chat-messages");
  if (!msgs) return;
  const div     = document.createElement("div");
  div.className = "user-row";
  const bubble  = document.createElement("div");
  bubble.className = "user-bubble";
  bubble.textContent = text; // textContent is XSS-safe
  div.appendChild(bubble);
  msgs.appendChild(div);
  _scrollToBottom(msgs);
}

/** Inserts the animated "Calm is typing…" placeholder row. */
function _addLoadingDots() {
  const msgs = document.getElementById("chat-messages");
  if (!msgs) return;
  const div     = document.createElement("div");
  div.className = "bubble-row";
  div.id        = "loading-row";
  div.innerHTML = `
    <div class="ai-avatar" aria-hidden="true">C</div>
    <div class="ai-bubble">
      <div class="loading-dots" aria-label="Calm is typing">
        <span></span><span></span><span></span>
      </div>
    </div>
  `;
  msgs.appendChild(div);
  _scrollToBottom(msgs);
}

/** Removes the loading dots row if present. */
function _removeLoadingDots() {
  const el = document.getElementById("loading-row");
  if (el) el.remove();
}

/**
 * Scrolls a container to its bottom.
 * @param {HTMLElement} el
 */
function _scrollToBottom(el) {
  el.scrollTop = el.scrollHeight;
}

/**
 * Escapes a string for safe insertion into innerHTML.
 * Covers the five characters that can initiate HTML injection.
 * @param {string} str
 * @returns {string}
 */
function _escapeHtml(str) {
  if (typeof str !== "string") return "";
  return str
    .replace(/&/g,  "&amp;")
    .replace(/</g,  "&lt;")
    .replace(/>/g,  "&gt;")
    .replace(/"/g,  "&quot;")
    .replace(/'/g,  "&#39;");
}

if (typeof module !== "undefined")
  module.exports = {
    _escapeHtml,
    _generateSimulatedChatResponse,
    _responseCache,
    injectAIResponse,
    sendChat,
    COMPANION_SYSTEM_PROMPT,
  };
