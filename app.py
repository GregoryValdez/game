import os

from flask import Flask, jsonify, request
from flask_sqlalchemy import SQLAlchemy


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
    uri = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://postgres:postgres@localhost:5432/game_catalog",
    )
    if uri.startswith("postgres://"):
        uri = uri.replace("postgres://", "postgresql://", 1)
    if uri.startswith("postgresql://") and "+psycopg" not in uri:
        uri = uri.replace("postgresql://", "postgresql+psycopg://", 1)
    return uri


def create_app():
    app = Flask(__name__)
    app.config["SQLALCHEMY_DATABASE_URI"] = database_uri()
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
    db.init_app(app)

    @app.cli.command("init-db")
    def init_db():
        db.create_all()
        print("Database tables created.")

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
        data = request.get_json(silent=True)
        if not isinstance(data, dict):
            return jsonify({"error": "Request body must be a JSON object"}), 400
        if not valid_text(data.get("title")):
            return jsonify({"error": "title is required"}), 400

        game = Game(
            title=data["title"].strip(),
            genre=optional_text(data.get("genre")),
            platform=optional_text(data.get("platform")),
        )
        db.session.add(game)
        db.session.commit()
        return jsonify(game.to_dict()), 201

    @app.route("/games/<int:game_id>", methods=["PUT"])
    def update_game(game_id):
        game = db.session.get(Game, game_id)
        if game is None:
            return jsonify({"error": "Game not found"}), 404

        data = request.get_json(silent=True)
        if not isinstance(data, dict) or not data:
            return jsonify({"error": "Request body must contain JSON fields"}), 400

        if "title" in data:
            if not valid_text(data["title"]):
                return jsonify({"error": "title must be a non-empty string"}), 400
            game.title = data["title"].strip()
        if "genre" in data:
            game.genre = optional_text(data["genre"])
        if "platform" in data:
            game.platform = optional_text(data["platform"])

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

    return app


def valid_text(value):
    return isinstance(value, str) and bool(value.strip())


def optional_text(value):
    if value is None:
        return None
    return value.strip() if isinstance(value, str) and value.strip() else None


app = create_app()
