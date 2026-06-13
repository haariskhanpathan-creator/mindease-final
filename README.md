# MindEase — Mental Wellness Tracker

A GenAI-powered mental wellness companion for students preparing for
NEET, JEE, CUET, CAT, GATE, UPSC, and other high-stakes Indian board exams.

## Features

| Tab | What it does |
|-----|-------------|
| **Journal** | Mood selection, exam tagging, free-form journaling → AI analysis |
| **Companion** | Multi-turn conversational AI with full session memory |
| **Insights** | Mood chart, AI-detected stress triggers, recurring themes |
| **Toolkit** | 4-7-8 guided breathing, affirmations, micro-wellness checklist, helplines |

---

## Project structure

```
mental-wellness-tracker/
├── index.html          ← Single-page app shell + all panel markup
├── css/
│   └── style.css       ← Full design system (light + dark mode)
└── js/
    ├── data.js         ← Constants, shared state, demo data
    ├── app.js          ← Bootstrap, tab routing, streak/affirmation/checklist
    ├── journal.js      ← Mood/exam selection, AI journal analysis
    ├── chat.js         ← Multi-turn AI companion chat
    ├── insights.js     ← Mood chart, stress-trigger bars, theme pills
    └── breathing.js    ← 4-7-8 guided breathing exercise
```

---

## Quick start

### Option 1 — Open directly in a browser
```bash
# No build step needed
open index.html
```
> The Anthropic API is called directly from the browser.
> You need to add your API key (see Configuration below).

### Option 2 — Serve locally (recommended)
```bash
npx serve .
# or
python3 -m http.server 8080
```
Then open `http://localhost:8080`.

---

## Configuration

The app calls `https://api.anthropic.com/v1/messages` directly from the browser.

**For development**, add your Anthropic API key in `js/data.js`:

```js
// js/data.js — add after API_URL
const API_KEY = "sk-ant-...";   // ⚠ never commit this
```

Then pass it in every fetch call in `chat.js` and `journal.js`:

```js
headers: {
  "Content-Type":  "application/json",
  "x-api-key":     API_KEY,
  "anthropic-version": "2023-06-01",
},
```

**For production**, proxy API calls through your own backend so the key is never
exposed in the browser.

---

## Customisation

### Adding a new exam
Edit `EXAMS` in `js/data.js` (or add a button in `index.html`):
```html
<button class="exam-tag" onclick="selectExam(this)">CLAT</button>
```

### Adjusting the AI personality
Edit `COMPANION_SYSTEM_PROMPT` in `js/chat.js`.

### Changing the breathing technique
Edit `BREATH_PHASES` and `BREATH_CYCLES` in `js/data.js`.

### Updating demo mood/stress data
Edit `WEEK_MOOD` and `STRESS_TRIGGERS` in `js/data.js`.
In a production app these would be loaded from a user's stored entries.

---

## Helplines (India)

| Service | Number | Hours |
|---------|--------|-------|
| iCall | 9152987821 | Mon–Sat, 8am–10pm |
| Vandrevala Foundation | 1860-2662-345 | 24/7 |
| NIMHANS | 080-46110007 | — |
| Snehi | 044-24640050 | Mon–Sat, 8am–10pm |

---

## Tech stack

- Vanilla HTML / CSS / JS — zero build step, zero dependencies
- [Tabler Icons](https://tabler.io/icons) webfont (CDN)
- Anthropic Claude API (`claude-sonnet-4-6`)

---

## Roadmap / extensions

- [ ] LocalStorage persistence for journal entries and mood history
- [ ] Backend proxy for secure API key handling
- [ ] Push notifications for daily check-in reminders
- [ ] Export journal entries as PDF
- [ ] Teacher/parent dashboard view (opt-in)
- [ ] Offline mode with cached affirmations and breathing tool
