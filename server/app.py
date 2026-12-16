from __future__ import annotations

import base64
import os
from pathlib import Path
from urllib.parse import urlparse

import requests
from dotenv import load_dotenv
from flask import Flask, Response, jsonify, request


PROJECT_ROOT = Path(__file__).resolve().parents[1]
load_dotenv(PROJECT_ROOT / ".env")

BRIA_REMOVE_BACKGROUND_URL = "https://engine.prod.bria-api.com/v2/image/edit/remove_background"
MAX_IMAGE_BYTES = 5_400_000
ALLOWED_MIME_TYPES = {"image/png", "image/jpeg", "image/webp"}

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 6 * 1024 * 1024


def error_response(message: str, status: int):
    return jsonify({"error": message}), status


def configured_api_token() -> str:
    api_token = (os.getenv("BRIA_API_TOKEN") or os.getenv("BRIA_API_KEY") or "").strip()
    if api_token == "add-your-bria-api-token-here":
        return ""
    return api_token


@app.errorhandler(413)
def request_too_large(_error):
    return error_response("That image is too large. Choose a smaller photo and try again.", 413)


@app.get("/api/health")
def health():
    return jsonify({"ok": True, "configured": bool(configured_api_token())})


@app.post("/api/remove-bg")
def remove_background():
    origin = request.headers.get("Origin")
    if origin:
        parsed_origin = urlparse(origin)
        if parsed_origin.scheme not in {"http", "https"} or parsed_origin.hostname not in {"localhost", "127.0.0.1"}:
            return error_response("This local service only accepts requests from Pressed running on this device.", 403)

    api_token = configured_api_token()
    if not api_token:
        return error_response("Add a Bria API token to the local .env file, then restart the Python service.", 503)

    image = request.files.get("image")
    if image is None:
        return error_response("Choose a photo before removing its background.", 400)
    if image.mimetype not in ALLOWED_MIME_TYPES:
        return error_response("Use a PNG, JPEG, or WebP image.", 415)

    image_bytes = image.read(MAX_IMAGE_BYTES + 1)
    if not image_bytes:
        return error_response("The selected image is empty.", 400)
    if len(image_bytes) > MAX_IMAGE_BYTES:
        return error_response("The compressed image is too large for this request. Choose a smaller photo.", 413)

    payload = {
        "image": base64.b64encode(image_bytes).decode("ascii"),
        "model": "RMBG2",
        "sync": True,
    }

    try:
        response = requests.post(
            BRIA_REMOVE_BACKGROUND_URL,
            headers={
                "api_token": api_token,
                "Accept": "application/json",
                "Content-Type": "application/json",
                "User-Agent": "BriaPlatform/APIDocs/LLMsAgent",
            },
            json=payload,
            timeout=(15, 120),
        )
    except requests.RequestException:
        app.logger.exception("Bria background removal request failed")
        return error_response("Could not reach Bria. Check your internet connection and try again.", 502)

    try:
        result = response.json()
    except ValueError:
        result = {}

    provider_error = result.get("error") if isinstance(result, dict) else None
    if response.status_code >= 400 or provider_error:
        provider_error = provider_error if isinstance(provider_error, dict) else {}
        message = provider_error.get("message")
        details = provider_error.get("details")
        status = response.status_code if 400 <= response.status_code <= 599 else 502
        if not message:
            if status == 401:
                message = "Bria rejected this API token. Check that the Bria token in .env is correct."
            elif status == 403:
                message = "Bria denied this request. Check API access and available credits."
            else:
                message = "Bria could not remove the background. Please try again."
        if details and str(details) not in str(message):
            message = f"{message} {details}"
        return error_response(str(message)[:300], status)

    generated = result.get("result", {}) if isinstance(result, dict) else {}
    image_url = generated.get("image_url") if isinstance(generated, dict) else None
    if not image_url:
        return error_response("Bria returned no processed image. Please try again.", 502)

    parsed_url = urlparse(image_url)
    if parsed_url.scheme != "https" or not parsed_url.hostname:
        return error_response("Bria returned an invalid result link.", 502)

    try:
        image_response = requests.get(image_url, timeout=(15, 120))
        image_response.raise_for_status()
    except requests.RequestException:
        app.logger.exception("Could not download the temporary Bria result")
        return error_response("The processed image could not be downloaded. Please try again.", 502)

    content_type = image_response.headers.get("Content-Type", "image/png").split(";", 1)[0]
    if not content_type.startswith("image/"):
        return error_response("Bria returned an unsupported result format.", 502)

    headers = {"X-Content-Type-Options": "nosniff"}
    request_id = result.get("request_id") if isinstance(result, dict) else None
    if request_id:
        headers["X-Bria-Request-Id"] = str(request_id)
    return Response(image_response.content, mimetype=content_type, headers=headers)


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=False)
