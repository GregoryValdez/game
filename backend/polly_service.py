"""Thin wrapper around Amazon Polly so Flask routes never touch boto3 directly.

Credentials come from the local AWS CLI profile (``aws configure`` /
``AWS_PROFILE``). Nothing here reads keys from the repo or the browser.
"""

import os

import boto3

ALLOWED_VOICES = ("Joanna", "Matthew", "Amy")
DEFAULT_VOICE = "Joanna"
ENGINE = "neural"

_client = None


def _polly_client():
    global _client
    if _client is None:
        region = (
            os.getenv("AWS_REGION")
            or boto3.session.Session().region_name
            or "us-east-1"
        )
        _client = boto3.client("polly", region_name=region)
    return _client


def describe_game(game):
    """Build the sentence Polly reads for a game, e.g. 'Zelda. An Adventure game on Switch.'"""
    sentence = f"{game.title}."
    if game.genre and game.platform:
        article = "An" if game.genre[0].lower() in "aeiou" else "A"
        sentence += f" {article} {game.genre} game on {game.platform}."
    elif game.genre:
        article = "An" if game.genre[0].lower() in "aeiou" else "A"
        sentence += f" {article} {game.genre} game."
    elif game.platform:
        sentence += f" Available on {game.platform}."
    return sentence


def synthesize(text, voice_id=DEFAULT_VOICE):
    """Return MP3 bytes for ``text``. Raises botocore errors on failure."""
    if voice_id not in ALLOWED_VOICES:
        raise ValueError(f"Unsupported voice: {voice_id}")
    response = _polly_client().synthesize_speech(
        Text=text,
        VoiceId=voice_id,
        Engine=ENGINE,
        OutputFormat="mp3",
    )
    with response["AudioStream"] as stream:
        return stream.read()
