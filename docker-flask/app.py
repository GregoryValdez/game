import os

from botocore.exceptions import BotoCoreError, ClientError
from flask import Flask, Response, jsonify, request, render_template 
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from werkzeug.exceptions import RequestEntityTooLarge

import polly_service
import time
import sys 

app = Flask(__name__)

# PostgreSQL connection string
app.config['SQLALCHEMY_DATABASE_URI'] = 'postgresql+psycopg://miket:pgsql@games-db:543 2/games'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db = SQLAlchemy()


class Game(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(120), nullable=False)
    genre = db.Column(db.String(80), nullable=True)
    platform = db.Column(db.String(80), nullable=True)

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "genre": self.genre,
            "platform": self.platform,
        }


def database_uri():
    uri = os.getenv("DATABASE_URL", "postgresql+psycopg:///game_catalog")
    if uri.startswith("postgres://"):
        return uri.replace("postgres://", "postgresql+psycopg://", 1)
    if uri.startswith("postgresql://"):
        return uri.replace("postgresql://", "postgresql+psycopg://", 1)
    return uri


def parse_game_payload(data, *, partial=False):
    if not isinstance(data, dict):
        return None, "Request body must be a JSON object"
    if partial and not data:
        return None, "Request body must contain JSON fields"

    allowed_lengths = {"title": 120, "genre": 80, "platform": 80}
    unknown_fields = data.keys() - allowed_lengths.keys()
    if unknown_fields:
        return None, f"Unknown field: {sorted(unknown_fields)[0]}"
    if not partial and "title" not in data:
        return None, "title is required"

    cleaned = {}
    for field, value in data.items():
        if field == "title":
            if not isinstance(value, str) or not value.strip():
                return None, "title must be a non-empty string"
            value = value.strip()
        elif value is not None:
            if not isinstance(value, str):
                return None, f"{field} must be a string or null"
            value = value.strip() or None

        if value is not None and len(value) > allowed_lengths[field]:
            return None, f"{field} must be at most {allowed_lengths[field]} characters"
        cleaned[field] = value

    return cleaned, None


def create_app(config=None):
    app = Flask(__name__)
    app.config["SQLALCHEMY_DATABASE_URI"] = database_uri()
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    app.config["MAX_CONTENT_LENGTH"] = 16 * 1024
    app.config["FRONTEND_ORIGIN"] = os.getenv(
        "FRONTEND_ORIGIN", "http://localhost:5173"
    )
    if config:
        app.config.update(config)
    origin = app.config["FRONTEND_ORIGIN"]
    if not origin.strip() or "*" in origin:
        raise ValueError(
            "FRONTEND_ORIGIN must be one specific origin such as "
            f"http://localhost:5173, not {origin!r}"
        )
    db.init_app(app)
    CORS(app, origins=[app.config["FRONTEND_ORIGIN"]])

    @app.cli.command("init-db")
    def init_db():
        db.create_all()
        print("Database tables created.")

    @app.route("/health", methods=["GET"])
    def health():
        try:
            db.session.execute(text("SELECT 1"))
        except SQLAlchemyError:
            db.session.rollback()
            app.logger.exception("Database health check failed")
            return jsonify({"status": "unhealthy"}), 503
        return jsonify({"status": "ok"})

    @app.route("/games", methods=["GET"])
    def list_games():
        games = Game.query.order_by(Game.id).all()
        return jsonify([game.to_dict() for game in games])

    @app.route("/games/<int:game_id>", methods=["GET"])
    def get_game(game_id):
        game = db.session.get(Game, game_id)
        if game is None:
            return jsonify({"error": "Game not found"}), 404
        return jsonify(game.to_dict())

    @app.route("/games", methods=["POST"])
    def create_game():
        data, error = parse_game_payload(request.get_json(silent=True))
        if error:
            return jsonify({"error": error}), 400

        game = Game(**data)
        db.session.add(game)
        db.session.commit()
        return jsonify(game.to_dict()), 201

    @app.route("/games/<int:game_id>", methods=["PUT"])
    def update_game(game_id):
        game = db.session.get(Game, game_id)
        if game is None:
            return jsonify({"error": "Game not found"}), 404

        data, error = parse_game_payload(
            request.get_json(silent=True), partial=True
        )
        if error:
            return jsonify({"error": error}), 400

        for field, value in data.items():
            setattr(game, field, value)
        db.session.commit()
        return jsonify(game.to_dict())

    @app.route("/games/<int:game_id>", methods=["DELETE"])
    def delete_game(game_id):
        game = db.session.get(Game, game_id)
        if game is None:
            return jsonify({"error": "Game not found"}), 404

        db.session.delete(game)
        db.session.commit()
        return jsonify({"message": "Game deleted"})

    @app.route("/games/<int:game_id>/speech", methods=["GET"])
    def game_speech(game_id):
        game = db.session.get(Game, game_id)
        if game is None:
            return jsonify({"error": "Game not found"}), 404

        voice = request.args.get("voice", polly_service.DEFAULT_VOICE)
        if voice not in polly_service.ALLOWED_VOICES:
            allowed = ", ".join(polly_service.ALLOWED_VOICES)
            return jsonify({"error": f"voice must be one of: {allowed}"}), 400

        try:
            audio = polly_service.synthesize(
                polly_service.describe_game(game), voice
            )
        except (BotoCoreError, ClientError):
            app.logger.exception("Polly synthesis failed for game %s", game_id)
            return jsonify({"error": "Speech service unavailable"}), 502

        return Response(audio, mimetype="audio/mpeg")

    @app.errorhandler(SQLAlchemyError)
    def handle_database_error(_error):
        db.session.rollback()
        app.logger.exception(
            "Database operation failed (%s)", type(_error).__name__
        )
        return jsonify({"error": "Database operation failed"}), 503

    @app.errorhandler(RequestEntityTooLarge)
    def handle_large_request(_error):
        app.logger.warning("Rejected oversized request: %s", _error.name)
        return jsonify({"error": "Request body exceeds the 16 KB limit"}), 413

    def wait_for_db():
        """Wait for database to be ready"""
        max_retries = 10
        retry_count = 0

        while retry_count < max_retries:
            try:
                # Use app context when connecting
                with app.app_context():
                    db.engine.connect()
                    print("Database connection established!")
                    return True
            except Exception as e:
                retry_count += 1
                print(
                    f"Database not ready yet (attempt {retry_count}/{max_retries}): {e}")
                time.sleep(2)

        print("Could not connect to database after maximum retries")
        sys.exit(1)

    @app.route('/')
    def index():
        games = Game.query.all()
        return render_template('index.html', games=games)

    if __name__ == '__main__':
        # Wait for database to be ready before starting
        wait_for_db()
        app.run(debug=True, host='0.0.0.0', port=5000)

    return app

app = create_app()
