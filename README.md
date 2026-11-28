# Flask PostgreSQL Game Catalog API

A beginner-friendly local JSON API for managing games. It uses Flask and
PostgreSQL only and does not include authentication or a frontend.

## Requirements

- Python 3
- PostgreSQL
- `pip`

## Local setup

1. Open the project directory:

   ```bash
   cd /home/miket/codeplatoon/labs/flask/project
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

   The default connection is:

   ```text
   postgresql+psycopg://postgres:postgres@localhost:5432/game_catalog
   ```

   To use another PostgreSQL account or database, set `DATABASE_URL`:

   ```bash
   export DATABASE_URL='postgresql+psycopg://USER:PASSWORD@localhost:5432/game_catalog'
   ```

5. Create the database table:

   ```bash
   flask --app app init-db
   ```

6. Start the API:

   ```bash
   flask --app app run --port 8000
   ```

The API is available at `http://127.0.0.1:8000`.

## Routes

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/games` | List all games |
| `GET` | `/games/<id>` | Retrieve one game |
| `POST` | `/games` | Create a game |
| `PUT` | `/games/<id>` | Update a game |
| `DELETE` | `/games/<id>` | Delete a game |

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
