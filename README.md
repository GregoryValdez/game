# Game Catalog (Flask + React + Polly, local)

A beginner-friendly local game catalog. A Flask JSON API stores games in
PostgreSQL. A React (Vite) UI lets you browse and edit them, and Amazon Polly
reads a game aloud through a Flask route. Everything runs locally. The full
plan is in [`docs/PLAN.md`](docs/PLAN.md).

## Status

| Part | State |
| --- | --- |
| Flask CRUD API + PostgreSQL | Built |
| CORS for the Vite origin | Built |
| `GET /games/<id>/speech` (Polly proxy) | Built |
| React UI in `frontend/` | Built |

## Architecture

```text
Browser: React (Vite dev server, :5173)
        |  fetch JSON / <audio src>
        v
Flask JSON API (:8000)  ---->  PostgreSQL (game_catalog)
        |
        +----> Amazon Polly (boto3, server-side credentials)
```

The browser never calls AWS. Flask calls Polly using your local AWS CLI
profile, so no AWS keys go in the repo or the frontend.

## Requirements

- Python 3 and `pip`
- PostgreSQL
- Node.js and `npm` (for the React UI)
- AWS CLI configured with a profile that allows `polly:SynthesizeSpeech`

## Configuration

| Variable | Used by | Default | Committed? |
| --- | --- | --- | --- |
| `DATABASE_URL` | Flask | `postgresql+psycopg:///game_catalog` | No |
| `FRONTEND_ORIGIN` | Flask CORS | `http://localhost:5173` | No |
| `AWS_PROFILE` / `AWS_REGION` | boto3 Polly | CLI default profile / `us-east-1` | No (lives in `~/.aws`) |
| `VITE_API_BASE_URL` | React | `http://localhost:8000` | No (`frontend/.env`) |

Never put AWS keys in any `VITE_` variable. Vite bundles those values into
the browser.

## Backend setup (Flask API)

1. Open the project directory:

   ```bash
   cd /home/miket/codeplatoon/projects/aico/Module01-Systems/Week03-SWE_Lifecycle/Day04AM-Optimize/labs/lab01-project/project_app
   ```

2. Create and activate a virtual environment:

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install dependencies:

   ```bash
   pip install -r requirements.txt
   ```

4. Create a PostgreSQL database:

   ```bash
   createdb game_catalog
   ```

   By default, the app connects over the local PostgreSQL socket using your
   operating-system username, with the database `game_catalog`. If your local
   PostgreSQL setup requires a username or password, set `DATABASE_URL`:

   ```bash
   export DATABASE_URL='postgresql+psycopg://USER:PASSWORD@localhost:5432/game_catalog'
   ```

5. Move into the backend directory and create the database table. The Flask
   commands must run from `backend/`, where `app.py` lives:

   ```bash
   cd backend
   flask --app app init-db
   ```

6. Start the API (still in `backend/`):

   ```bash
   flask --app app run --port 8000
   ```

The API is available at `http://127.0.0.1:8000`.

## Frontend setup (React UI)

Keep Flask running. In a second terminal, from the project directory
(`project_app/`, not `backend/`):

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. The Vite port is pinned to 5173 so it matches
`FRONTEND_ORIGIN`. Restart `npm run dev` after any change to `.env`.

In the UI you can add, edit and delete games, pick a voice, and click
**Listen** to hear a game read aloud. A badge in the header shows whether the
API and database are reachable.

Frontend layout:

```text
frontend/src/
  services/api.js            # fetch wrappers for every Flask route
  components/GameList.jsx    # game cards with Listen / Edit / Delete
  components/GameForm.jsx    # add and edit form
  components/ListenButton.jsx# fetches the MP3 from Flask and plays it
  App.jsx                    # layout and state
```

Lint and build: `npm run lint` and `npm run build`.

## Routes

| Method | Path | Description | State |
| --- | --- | --- | --- |
| `GET` | `/games` | List all games | Built |
| `GET` | `/games/<id>` | Retrieve one game | Built |
| `POST` | `/games` | Create a game | Built |
| `PUT` | `/games/<id>` | Update a game | Built |
| `DELETE` | `/games/<id>` | Delete a game | Built |
| `GET` | `/health` | Check API and database connectivity | Built |
| `GET` | `/games/<id>/speech?voice=<VoiceId>` | MP3 of the game read aloud (`audio/mpeg`) | Built |

JSON writes accept `title` (required when creating), `genre`, and `platform`.
Unknown fields and invalid values are rejected. Request bodies are limited to
16 KB. Errors return JSON as `{"error": "..."}`.

Speech route rules:

- Voices are limited to `Joanna` (default), `Matthew`, and `Amy`, all using the neural engine.
- The spoken text is built from the stored game. The request cannot supply text.
- An unknown game returns `404`, an invalid voice returns `400`, and a Polly failure returns `502` with `{"error": "Speech service unavailable"}`.

## Example requests

Create a game:

```bash
curl -X POST http://127.0.0.1:8000/games \
  -H 'Content-Type: application/json' \
  -d '{"title":"Zelda","genre":"Adventure","platform":"Nintendo Switch"}'
```

Get a game:

```bash
curl http://127.0.0.1:8000/games/1
```

Update a game:

```bash
curl -X PUT http://127.0.0.1:8000/games/1 \
  -H 'Content-Type: application/json' \
  -d '{"genre":"Action-adventure"}'
```

Delete a game:

```bash
curl -X DELETE http://127.0.0.1:8000/games/1
```

Check CORS. The first request should include
`Access-Control-Allow-Origin: http://localhost:5173`. The second should not:

```bash
curl -i -H "Origin: http://localhost:5173" http://127.0.0.1:8000/games
curl -i -H "Origin: http://evil.example" http://127.0.0.1:8000/games
```

Save a game's audio (calls Polly, so it needs valid AWS credentials):

```bash
curl -s -o game1.mp3 -w "%{http_code} %{content_type}\n" \
  "http://127.0.0.1:8000/games/1/speech?voice=Matthew"
```

## Run tests

With the virtual environment active, from the project directory:

```bash
cd backend
python -m unittest
```

Expect `Ran 10 tests ... OK`. If you see `NO TESTS RAN`, you are not in
`backend/`. Tests use in-memory SQLite and mock Polly, so the test suite never needs
PostgreSQL or AWS.

## Troubleshooting

- **Every route returns 503:** check that PostgreSQL is running and that `DATABASE_URL` is correct. `GET /health` reports the database status.
- **Listen fails with 502:** run `aws sts get-caller-identity` to confirm your AWS credentials are valid.
- **Browser shows a CORS error:** make sure the UI runs on `http://localhost:5173`, or set `FRONTEND_ORIGIN`. Do not use `*`.
