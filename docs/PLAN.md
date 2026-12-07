# PLAN.md — Game Catalog (Flask + React + Polly, local)

> Official plan for this repo (`project_app/`). Messy thoughts go in `NOTES.md` at the repo root.
> If intent changes on purpose, update this file in the same commit.

## Current system

- **App purpose:** Local JSON API for keeping a catalog of games (title, genre, platform).
- **Main routes:** `GET /games`, `GET /games/<id>`, `POST /games`, `PUT /games/<id>`, `DELETE /games/<id>`, `GET /health`
- **Models/tables:** `Game` (`id`, `title` ≤120, `genre` ≤80, `platform` ≤80)
- **How to run:** `flask --app app init-db` once, then `flask --app app run --port 8000`. Tests: `python -m unittest` (SQLite in memory).
- **Already in place:** payload allowlist and length checks, 16 KB body limit, JSON 4xx/5xx error bodies.
- **What a user still cannot do in a browser:** nothing in scope. The React UI, CORS, and Polly speech route are built (see Build order).

## Constraints (from NOTES.md)

- Stack: Python, Flask, PostgreSQL, React, and Polly, as this plan describes
- Runs locally
- Simple CRUD JSON API
- README with setup steps
- Project location: `Module01-Systems/Week03-SWE_Lifecycle/Day04AM-Optimize/labs/lab01-project/project_app/`

## Product idea and MVP

**Product idea:** A local game catalog for creating and managing games, served as JSON by Flask, used through a React UI, and read aloud by Polly.

**Must-have MVP features:**

1. Create a game
2. List all games
3. Retrieve a game
4. Update a game
5. Delete a game
6. Hear a game read aloud (Polly, added for Week 3)

All six features are built in the API and the React UI.

## Product goal (end of Week 3)

A user opens the React app at `http://localhost:5173`, browses, adds, edits and deletes games, and clicks **Listen** on any game to hear it read aloud by Amazon Polly.

## Target architecture (local only)

```text
Browser: React (Vite dev server, :5173)
        |  fetch JSON / <audio src>
        v
Flask JSON API (:8000)  ---->  PostgreSQL (game_catalog)
        |
        +----> Amazon Polly (boto3, server-side credentials)
```

## Decisions

### Decision A — API contract for the UI

| UI need | Method + path | Exists? | Day to add |
| --- | --- | --- | --- |
| List games | `GET /games` | Yes | — |
| View one game | `GET /games/<id>` | Yes | — |
| Add game | `POST /games` | Yes | — |
| Edit game | `PUT /games/<id>` | Yes | — |
| Delete game | `DELETE /games/<id>` | Yes | — |
| API status banner | `GET /health` | Yes | — |
| Hear a game read aloud | `GET /games/<id>/speech?voice=<VoiceId>` → `audio/mpeg` | No | Day 3 Phase 1 |

- **Choice:** keep the current paths (`/games`, no `/api/v1` prefix).
- **Alternative:** move every route under `/api/v1` with a Blueprint.
- **Why rejected for now:** it churns the README, tests and every curl example for no user-visible gain. Revisit only if a second resource appears.

### Decision B — Where Polly lives: **Flask proxy**

- **Choice:** React never calls AWS. Flask builds the sentence from the stored game (for example "Zelda. An Adventure game on Nintendo Switch.") and calls `polly.synthesize_speech` with boto3. It streams back MP3 bytes.
- **Credentials:** boto3 reads the local AWS CLI profile (`aws configure` / `AWS_PROFILE`). No AWS keys in the repo, in `.env` files the UI reads, or in any `VITE_` variable.
- **Input guardrails:**
  - The text comes from the database, never from the request, so nobody can send free text to Polly.
  - `voice` is checked against an allowlist: `Joanna`, `Matthew`, `Amy` (engine `neural`, default `Joanna`).
  - Unknown game → 404 JSON. Bad voice → 400 JSON. Polly or boto errors → 502 JSON `{"error": "Speech service unavailable"}`, logged server-side.
- **Alternative:** browser SDK (`@aws-sdk/client-polly` with `VITE_AWS_*` keys in `.env`).
- **Why rejected:** `VITE_` values ship in the browser bundle, so the keys would be exposed. A Flask proxy also keeps one backend as the system of record.
- **Alternative 2:** `POST /speech` taking arbitrary text.
- **Why rejected:** it is open-ended input that costs money per call and needs extra validation. The game-based route covers the product need.

### Decision C — CORS for local development

- **Allowed origin:** `http://localhost:5173` only (Vite default). Read it from env `FRONTEND_ORIGIN` with that default.
- **Tool:** `flask-cors`, `CORS(app, origins=[FRONTEND_ORIGIN])`. No `*`.
- **How we test:**
  - `curl -i -H "Origin: http://localhost:5173" http://localhost:8000/games` shows `Access-Control-Allow-Origin: http://localhost:5173`.
  - The same request with `Origin: http://evil.example` shows no such header.
  - The browser Network tab shows the UI's fetch succeeding with no CORS error.
- **Alternative:** Vite dev-server proxy (`server.proxy`), which avoids CORS entirely.
- **Why rejected:** the lab teaches CORS explicitly, and an explicit origin gets us ready for a separate frontend host in Week 4.

### Decision D — Project layout

```text
project_app/
  app.py, test_app.py, requirements.txt   # Flask API (unchanged location)
  polly_service.py                        # boto3 wrapper: text + voice -> MP3 bytes
  frontend/                               # Vite + React app
    .env                                  # VITE_API_BASE_URL=http://localhost:8000 (gitignored)
    src/services/api.js                   # fetch wrappers for Decision A routes
    src/components/GameList.jsx, GameForm.jsx, ListenButton.jsx
    src/App.jsx                           # layout + state only
  README.md, NOTES.md
```

- **Choice:** keep the backend at the repo root and put the UI in `frontend/`.
- **Alternative:** split into `backend/` + `frontend/`.
- **Why rejected:** moving the files breaks the README commands and git history for no gain this week.

## Configuration

| Variable | Used by | Default | Committed? |
| --- | --- | --- | --- |
| `DATABASE_URL` | Flask | `postgresql+psycopg:///game_catalog` | No |
| `FRONTEND_ORIGIN` | Flask (CORS) | `http://localhost:5173` | No |
| `AWS_PROFILE` / `AWS_REGION` | boto3 (Polly) | CLI default profile / `us-east-1` | No (lives in `~/.aws`) |
| `VITE_API_BASE_URL` | React | `http://localhost:8000` | No (`frontend/.env`) |

Add `frontend/node_modules/` and `frontend/.env` to `.gitignore`.

## Build order

### Day 2 — Polly practice (scratch folder, not this repo)

- Voices and engines to try: Joanna, Matthew, Amy (neural vs standard).
- Notes to capture for Decision B: output format (`mp3`), latency per call, and the IAM action the app needs (`polly:SynthesizeSpeech`).

### Day 3 Phase 1 — Flask UI prep (first coding task) ✅ done

- **Goal:** add CORS and `GET /games/<id>/speech`, keeping all existing tests green.
- **Files likely touched:** `app.py`, new `polly_service.py`, `requirements.txt` (`flask-cors`, `boto3`), `test_app.py`, `README.md`.
- **Tests:** unit tests patch the boto3 client (`unittest.mock`), so they never hit AWS. Cover 200 audio, 404 game, 400 voice and 502 Polly error.
- **Test command (curl):**
  ```bash
  curl -i -H "Origin: http://localhost:5173" http://localhost:8000/games
  curl -s -o game1.mp3 -w "%{http_code} %{content_type}\n" "http://localhost:8000/games/1/speech?voice=Matthew"
  ```
- **Definition of done:**
  - `python -m unittest` passes.
  - The curl output shows the CORS header and `200 audio/mpeg`.
  - `game1.mp3` plays.
  - The work is committed.

### Day 3 Phases 2–3 — React UI ✅ done

1. Scaffold `frontend/` with `npm create vite@latest frontend -- --template react`.
2. Add `services/api.js`. Prove that `GET /games` renders in a list (checkpoint before anything else).
3. `GameForm` for create and edit, and a delete button with confirm. Show API `error` messages inline.
4. `ListenButton` sets `<audio src={`${API}/games/${id}/speech?voice=${voice}`}>` and has a voice dropdown limited to the allowlist.
5. Show a health banner from `GET /health`.

### Day 4 AM — Supervised refactors (≥3 approved, one at a time)

Candidates (pick from what the code actually needs):
- ~~Fix the README project path~~ (done)
- ~~Document every env var in the README for the API and the UI~~ (done, Configuration table)
- Split an oversized `App.jsx` into components and a service.
- Make error-body shapes the same across all routes.

Each refactor needs this loop: proposal → approve → `git diff` → run the path → commit with a one-line "why".

### Day 4 PM — Explainability gate

Be able to explain, without the agent chat:
- the request path UI → Flask → PostgreSQL / Polly
- why the Polly proxy keeps credentials safe
- each refactor commit

## Non-goals (this week)

> "A graphical frontend" was a Week 2 non-goal in NOTES.md. Week 3 drops it on purpose: React is now in scope.

- Docker, EC2, Launch Templates, ASG/ALB, or any deploy config (Week 4)
- Authentication or user accounts
- Browser-side AWS credentials or a Cognito identity pool
- Storing or caching MP3s in S3 or the database
- New backend frameworks, ORM swaps, or rewriting the app

## Risks to watch

1. **AWS credentials missing or expired.** Every Listen click fails. Mitigation: the 502 JSON plus a clear UI message, and `aws sts get-caller-identity` in the README troubleshooting.
2. **CORS misconfigured.** The UI looks "broken" while curl works. Mitigation: the origin tests in Decision C, and never fix it with `*`.
3. **PostgreSQL connection settings.** All CRUD fails. Mitigation: a `/health` banner in the UI and `DATABASE_URL` documented.
4. **Agent drift.** Generated code adds unplanned routes, deploy files, or browser AWS keys. Mitigation: review against this plan before every commit.
