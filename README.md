# 🎤 GD Arena - AI Group Discussion Simulator

A full-stack web app for practicing **group discussions (GD)** with AI participants and getting a scored performance report.

Built with **Node.js + Express**, a **vanilla HTML/CSS/JS** frontend, and **Google Gemini** for the AI (with smart offline fallbacks so it runs with zero API keys).

## Features

- **AI group discussion room** - debate a topic with 2-4 AI participants, each with a distinct style:
  - Maya - Constructive Supporter
  - Arjun - Critical Challenger
  - Nova - Analytical Thinker
  - Elena - Mediator
- **Topic library + AI topic generator** - 10 curated topics or invent your own
- **Voice input** via the Web Speech API (speech-to-text) and optional text-to-speech playback of AI replies
- **8-competency evaluation** - Communication, Fluency, Vocabulary, Content Quality, Confidence, Leadership, Teamwork, Critical Thinking
- **Visual report** - animated score ring, grade, hand-drawn radar chart, competency bars
- **Coaching feedback** - key strengths, areas to improve, actionable recommendations
- **History** - every session stored with its full transcript, searchable
- **Accounts** - register/login with JWT auth (passwords hashed with bcrypt)
- **Works offline** - without a Gemini key, responses and scoring fall back to built-in engines

## Quick start

```bash
npm install
cp .env.example .env    # optional: edit JWT_SECRET / GEMINI_API_KEY
npm start
```

Open <http://localhost:3000>, register an account, and start a discussion.

> **Gemini API key (optional):** get a free key at [aistudio.google.com](https://aistudio.google.com) and either put it in `.env` or paste it on the dashboard after signing in.

## Project structure

```
gd-arena/
├── server.js              # Express entry point
├── src/
│   ├── store.js           # Tiny JSON-file database (data/db.json)
│   ├── auth.js            # JWT auth middleware and helpers
│   ├── personas.js        # AI participant personas + offline replies
│   ├── topics.js          # Curated topic library
│   ├── gemini.js          # Gemini API client + JSON parsing
│   ├── evaluate.js        # AI evaluation + heuristic fallback scoring
│   └── routes/
│       ├── auth.js        # Register, login, me, settings
│       ├── topics.js      # Topic list + AI generation
│       └── sessions.js    # Create session, turns, finish + evaluation
└── public/
    ├── index.html         # Login / register
    ├── dashboard.html     # Stats, new discussion setup, API key
    ├── room.html          # Live discussion room
    ├── results.html       # Evaluation report
    ├── history.html       # Past sessions
    ├── css/main.css
    └── js/                # api, speech, dashboard, room, results, history
```

## API overview

| Method | Route | Description |
| --- | --- | --- |
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Sign in, returns JWT |
| GET | `/api/auth/me` | Current user |
| PUT | `/api/auth/settings` | Save a Gemini API key for the account |
| GET | `/api/topics` | List curated topics |
| POST | `/api/topics/generate` | Generate a topic with Gemini (falls back to presets) |
| GET | `/api/sessions` | List your sessions |
| POST | `/api/sessions` | Create a discussion session |
| GET | `/api/sessions/:id` | Get one session with transcript |
| POST | `/api/sessions/:id/turns` | Submit your turn, receive AI replies |
| POST | `/api/sessions/:id/finish` | End the discussion and generate the evaluation |

## Deploy (public HTTPS link)

The repo ships a `render.yaml` blueprint, so [Render](https://render.com) can host it for free:

1. Push this repo to GitHub.
2. On Render: **New → Blueprint**, connect the repo, and apply.
3. Render builds and starts it, then gives you a public HTTPS URL like `https://gd-arena.onrender.com`.

Free instances sleep after inactivity (first request wakes them in ~30s), and the filesystem is ephemeral - accounts/sessions reset when the service restarts. Add a persistent disk or a hosted database if you need durable data.

## Notes

- Data is stored in `data/db.json` (gitignored). It is a lightweight JSON store suitable for local/practice use - swap in a real database for production.
- API keys saved through the dashboard are stored in that local file; they are never committed to git.
- The app is a stateful Express server, so platforms like Render, Railway or Fly.io fit better than serverless hosts.

## License

MIT
