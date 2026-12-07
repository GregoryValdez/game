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

> The official plan is `../docs/PLAN.md`. This is the short version.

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
- Fixed: the README and these notes now match `../docs/PLAN.md`.

## Day 4 AM refactor list

<!-- Paste the approved proposals here. Cross out deploy work and new features. -->
