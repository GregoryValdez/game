I need a local Flask + PostgreSQL JSON API with a React UI and Amazon Polly voice for a beginner project.

Constraints:
- Python, Flask, PostgreSQL, React, and Polly per plan.
- Runnable locally
- Simple CRUD JSON API
- Include a README with setup steps

Do not write application code yet.

Draft a short plan with:
1) one-sentence product idea
2) 5 must-have features (MVP)
3) 3 non-goals for today
4) main routes (method + path)
5) one risk I should watch for

Keep it under one page.

## Game App Plan

> The official plan is `docs/PLAN.md`. This is the short version.

1. **Product idea:** A local game catalog for creating and managing games, served as JSON by Flask, used through a React UI, and read aloud by Polly.

2. **Must-have MVP features:**
   - Create a game
   - List all games
   - Retrieve a game
   - Update a game
   - Delete a game
   - Hear a game read aloud (Polly, added for Week 3)

3. **Non-goals:**
   - Authentication or user accounts
   - Production hosting or deployment (Docker, EC2, Launch Templates, ASG/ALB are Week 4)
   - Browser-side AWS credentials (Polly goes through Flask only)
   - ~~A graphical frontend~~ (dropped on purpose for Week 3: React is now in scope)

4. **Main routes:**
   - `GET /games` — list games
   - `GET /games/<id>` — retrieve a game
   - `POST /games` — create a game
   - `PUT /games/<id>` — update a game
   - `DELETE /games/<id>` — delete a game
   - `GET /health` — API and database status
   - `GET /games/<id>/speech?voice=<VoiceId>` — MP3 via Polly

5. **Risks:**
   - PostgreSQL credentials or connection settings could prevent every CRUD operation.
   - Missing or expired AWS credentials would break every Listen click.
   - A misconfigured CORS setup would make the UI look broken while curl still works.

## Plan vs code drift (Day 4 AM, Part 1)

- Built: CORS (Vite origin only), the `/games/<id>/speech` Polly route, and the `frontend/` React app. Verified with tests, curl and a real Polly call.
- Fixed: the README project path now points to `lab01-project/project_app`.
- Fixed: the README and these notes now match `docs/PLAN.md`.

## Day 4 AM refactor list

<!-- Paste the approved proposals here. Cross out deploy work and new features. -->

1. **Fix the README's run and test commands** — Approved, Done.
   - Files: `README.md`
   - Problem (operator-visible): from `project_app/`, `flask --app app run` failed with `Could not import 'app'`, and `python -m unittest` printed `NO TESTS RAN`, which can be mistaken for a pass.
   - Change: the setup steps and the "Run tests" section now `cd backend` first. The frontend step now says to start from `project_app/`.
   - Verified: following the README, `flask --app app routes` lists all 8 routes, and `python -m unittest` reports `Ran 10 tests ... OK`.

2. **Pin dependency versions in `requirements.txt`** — Approved, Done.
   - Files: `requirements.txt`
   - Problem (operator-visible, preventive): unpinned packages meant every fresh install, on a classmate's machine or the Week 4 server, could get newer, untested versions than the local `.venv`.
   - Change: pinned the versions already tested locally: `Flask==3.1.3`, `Flask-SQLAlchemy==3.1.1`, `psycopg[binary]==3.3.9`, `flask-cors==6.0.5`, `boto3==1.44.19`. Upgrades are now deliberate: bump a pin, reinstall, rerun the tests.
   - Verified: in a brand-new venv, `pip install -r requirements.txt` installed exactly those versions, and `python -m unittest` in `backend/` reported `Ran 10 tests ... OK`.

3. **Refuse a wildcard or empty `FRONTEND_ORIGIN` at startup** — Approved, Done.
   - Files: `backend/app.py`, `backend/test_app.py`
   - Problem (operator-visible, preventive): `FRONTEND_ORIGIN='*'` would silently let any website read, edit and delete games through the visitor's browser. Nothing would look broken.
   - Change: `create_app` raises `ValueError` if the origin is empty or contains `*`. The silent misconfiguration becomes a loud startup error.
   - Not covered: a malicious page can still trigger plain `GET /games/<id>/speech` requests (Polly cost) without CORS. Stopping that needs auth or rate limiting, which is out of scope.
   - Verified: `FRONTEND_ORIGIN='*' flask --app app routes` exits with the error. The default origin starts normally. `python -m unittest` reports `Ran 11 tests ... OK` (new test: `test_rejects_wildcard_or_empty_frontend_origin`).
