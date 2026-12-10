import unittest
from types import SimpleNamespace
from unittest.mock import patch

from botocore.exceptions import ClientError

import polly_service
from app import create_app, db


class GameApiTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite://",
            }
        )
        self.client = self.app.test_client()
        with self.app.app_context():
            db.create_all()

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    def test_game_crud(self):
        response = self.client.post(
            "/games",
            json={
                "title": "Puzzle Quest",
                "genre": "Puzzle",
                "platform": "PC",
            },
        )
        self.assertEqual(response.status_code, 201)
        game_id = response.json["id"]

        self.assertEqual(self.client.get("/games").json[0]["title"], "Puzzle Quest")
        self.assertEqual(self.client.get(f"/games/{game_id}").status_code, 200)

        response = self.client.put(
            f"/games/{game_id}", json={"genre": "Adventure"}
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["genre"], "Adventure")

        self.assertEqual(self.client.delete(f"/games/{game_id}").status_code, 200)
        self.assertEqual(self.client.get(f"/games/{game_id}").status_code, 404)

    def test_rejects_invalid_and_unknown_fields(self):
        invalid_payloads = [
            {"title": "   "},
            {"title": "Game", "genre": 12},
            {"title": "x" * 121},
            {"title": "Game", "admin": True},
        ]

        for payload in invalid_payloads:
            with self.subTest(payload=payload):
                response = self.client.post("/games", json=payload)
                self.assertEqual(response.status_code, 400)

    def test_health_check_and_request_size_limit(self):
        self.assertEqual(self.client.get("/health").json, {"status": "ok"})
        response = self.client.post(
            "/games",
            data=" " * (16 * 1024 + 1),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 413)
        self.assertEqual(
            response.json, {"error": "Request body exceeds the 16 KB limit"}
        )

    def test_database_errors_return_json_service_unavailable(self):
        with self.app.app_context():
            db.drop_all()

        with self.assertLogs("app", level="ERROR"):
            response = self.client.get("/games")
        self.assertEqual(response.status_code, 503)
        self.assertEqual(
            response.json, {"error": "Database operation failed"}
        )


class SpeechAndCorsTests(unittest.TestCase):
    def setUp(self):
        self.app = create_app(
            {
                "TESTING": True,
                "SQLALCHEMY_DATABASE_URI": "sqlite://",
            }
        )
        self.client = self.app.test_client()
        with self.app.app_context():
            db.create_all()
        self.game_id = self.client.post(
            "/games",
            json={"title": "Zelda", "genre": "Adventure", "platform": "Switch"},
        ).json["id"]

    def tearDown(self):
        with self.app.app_context():
            db.session.remove()
            db.drop_all()

    def test_describe_game_sentence(self):
        game = SimpleNamespace(title="Zelda", genre="Adventure", platform="Switch")
        self.assertEqual(
            polly_service.describe_game(game),
            "Zelda. An Adventure game on Switch.",
        )

    @patch("app.polly_service.synthesize", return_value=b"ID3fake-mp3")
    def test_speech_returns_mp3(self, mock_synthesize):
        response = self.client.get(f"/games/{self.game_id}/speech?voice=Matthew")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "audio/mpeg")
        self.assertEqual(response.data, b"ID3fake-mp3")
        mock_synthesize.assert_called_once_with(
            "Zelda. An Adventure game on Switch.", "Matthew"
        )

    @patch("app.polly_service.synthesize", return_value=b"ID3")
    def test_speech_defaults_to_joanna(self, mock_synthesize):
        self.client.get(f"/games/{self.game_id}/speech")
        self.assertEqual(mock_synthesize.call_args.args[1], "Joanna")

    @patch("app.polly_service.synthesize")
    def test_speech_unknown_game_and_bad_voice(self, mock_synthesize):
        self.assertEqual(self.client.get("/games/999/speech").status_code, 404)
        response = self.client.get(f"/games/{self.game_id}/speech?voice=Hacker")
        self.assertEqual(response.status_code, 400)
        mock_synthesize.assert_not_called()

    @patch(
        "app.polly_service.synthesize",
        side_effect=ClientError(
            {"Error": {"Code": "AccessDenied", "Message": "nope"}},
            "SynthesizeSpeech",
        ),
    )
    def test_speech_polly_failure_returns_502(self, _mock):
        with self.assertLogs("app", level="ERROR"):
            response = self.client.get(f"/games/{self.game_id}/speech")
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json, {"error": "Speech service unavailable"})

    def test_cors_allows_only_vite_origin(self):
        allowed = self.client.get(
            "/games", headers={"Origin": "http://localhost:5173"}
        )
        self.assertEqual(
            allowed.headers.get("Access-Control-Allow-Origin"),
            "http://localhost:5173",
        )
        blocked = self.client.get(
            "/games", headers={"Origin": "http://evil.example"}
        )
        self.assertIsNone(blocked.headers.get("Access-Control-Allow-Origin"))

    def test_rejects_wildcard_or_empty_frontend_origin(self):
        for origin in ("*", "", "   ", "http://*.example.com"):
            with self.subTest(origin=origin):
                with self.assertRaises(ValueError):
                    create_app(
                        {
                            "SQLALCHEMY_DATABASE_URI": "sqlite://",
                            "FRONTEND_ORIGIN": origin,
                        }
                    )


if __name__ == "__main__":
    unittest.main()
