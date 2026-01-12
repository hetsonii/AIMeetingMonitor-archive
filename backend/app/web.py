"""
Application factory for Flask app.
"""
import json
from datetime import timedelta
import traceback
from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException
from flask_session import Session

from app.services import start_mail_service
from app.routes import register_blueprints
from app.errors import Errors
from app.services.db import db
from app.constants import SECRET_KEY, DATABASE_URL, CORS_ALLOW_ORIGINS
import logging
logging.basicConfig(level=logging.DEBUG)

def create_app(test_config=None):
    """Create and configure the Flask application."""
    app = Flask(__name__)
    if test_config is None:
        app.config["SECRET_KEY"] = SECRET_KEY
        app.config["SQLALCHEMY_DATABASE_URI"] = DATABASE_URL
        app.config.setdefault("SESSION_TYPE", "sqlalchemy")
        app.config.setdefault("SESSION_SQLALCHEMY", db)
        app.config.setdefault("SESSION_PERMANENT", True)
        app.permanent_session_lifetime = timedelta(days=7)
    else:
        app.config.update(test_config)

    cors_origins = {
        origin.strip()
        for origin in app.config.get("CORS_ALLOW_ORIGINS", CORS_ALLOW_ORIGINS)
        if origin and origin.strip()
    }

    db.init_app(app)

    if app.config.get("SESSION_TYPE") == "sqlalchemy":
        Session(app)

    use_dummy_mail = app.config.get("USE_DUMMY_MAIL")
    if use_dummy_mail is None:
        use_dummy_mail = app.config.get("TESTING", False) or (test_config is not None)
    start_mail_service(use_dummy_mail)

    @app.after_request
    def apply_cors(response):
        origin = request.headers.get("Origin")
        app.logger.debug("Request Origin: %s", origin)
        if origin and origin in cors_origins:
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers.setdefault("Vary", "Origin")

            req_headers = request.headers.get("Access-Control-Request-Headers")
            if req_headers:
                response.headers["Access-Control-Allow-Headers"] = req_headers
            else:
                response.headers.setdefault("Access-Control-Allow-Headers", "Content-Type")

            req_method = request.headers.get("Access-Control-Request-Method")
            if req_method:
                response.headers["Access-Control-Allow-Methods"] = req_method
            else:
                response.headers.setdefault(
                    "Access-Control-Allow-Methods",
                    "GET,POST,PUT,PATCH,DELETE,OPTIONS",
                )
        return response

    @app.errorhandler(HTTPException)
    def handle_http_exception(err):
        """Return structured JSON for expected HTTP errors."""
        if err.code == 404:
            error_code = Errors.NOT_FOUND
        elif err.code in (401, 403):
            error_code = Errors.UNAUTHORIZED
        else:
            error_code = Errors.SERVER_ERROR

        payload = {"success": False, "error": error_code}
        description = getattr(err, "description", None)
        if description:
            payload["message"] = description

        response = err.get_response()
        response.data = json.dumps(payload)
        response.content_type = "application/json"
        response.status_code = err.code
        return response

    @app.errorhandler(Exception)
    def handle_bad_request(e):
        traceback.print_exc()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR}), 500

    register_blueprints(app)

    return app
