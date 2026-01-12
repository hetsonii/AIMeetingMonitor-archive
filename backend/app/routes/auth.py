import secrets
import hashlib
from datetime import datetime, timezone, timedelta
from urllib.parse import urlsplit
from flask import Blueprint, request, jsonify, session, render_template_string
from sqlalchemy.orm import joinedload
from sqlalchemy.exc import IntegrityError
from werkzeug.exceptions import BadRequest
import traceback
import os

from app.helpers.response import ensure_aware_utc
from app.helpers.security import compare_secqs, get_unique_token, hash_password
from app.models import User, SecurityQuestion
from app.helpers import hash_with_salt
from app.errors import Errors
from app.routes.common import require_session
from app.validators import *
from jsonschema import validate
from app.services.db import db
from app.constants import *
import app.services.mail as m
from app.templates import *
# Create Blueprint
auth_bp = Blueprint('auth', __name__)

# Constants
@auth_bp.post("/api/login_user")
def login_user():
    data = request.get_json(force=True)
    validate(instance=data, schema=login_schema)
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    try:
        ret = db.session.query(User).filter(User.email == email).all()
        if len(ret) == 0:
            return jsonify({"success": False, "error": Errors.INVALID_CREDENTIALS}), 401
        u = ret[0]
        if hash_with_salt(bytes.fromhex(u.salt), password) != u.password:
            return jsonify({"success": False, "error":Errors.INVALID_CREDENTIALS}), 401
        session["id"] = u.id
        db.session.commit()
        return jsonify({"success": True, "id": u.id, "state": u.state})
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@auth_bp.post("/api/logout_user")
def logout_user():
    session.pop("id", None)
    return jsonify({"success": True})


def _complete_user_verification(token):
    if token is None or len(token) != 64:
        return {"success": False, "error": Errors.INVALID_INPUT}, 400
    try:
        token_bytes = bytes.fromhex(token)
    except (TypeError, ValueError):
        return {"success": False, "error": Errors.INVALID_INPUT}, 400

    hashed_token = hashlib.sha256(token_bytes).hexdigest()
    try:
        u = (
            db.session.query(User)
            .filter(User.verification_token == hashed_token)
            .one_or_none()
        )
        if not u:
            return {"success": False, "error": Errors.INVALID_TOKEN}, 401
        if (
            u.verification_token_expiry is None
            or ensure_aware_utc(u.verification_token_expiry) < datetime.now(timezone.utc)
        ):
            return {"success": False, "error": Errors.INVALID_TOKEN}, 401
        u.state = "active"
        u.verification_token = None
        u.verification_token_expiry = None
        u.last_mail_sent = None
        db.session.commit()
        return {"success": True, "id": u.id}, 200
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return {
            "success": False,
            "error": Errors.SERVER_ERROR,
            "message": str(e),
        }, 500

def _verification_redirect_target():
    if FRONTEND_URL:
        return FRONTEND_URL.rstrip("/")
    return None

@auth_bp.get("/api/verify_user/<token>")
def verify_user(token):
    print(token)
    data, status = _complete_user_verification(token)
    return jsonify(data), status


def _complete_password_reset(token: str, new_password: str):
    if token is None or len(token) != 64:
        return {"success": False, "error": Errors.INVALID_INPUT}, 400
    token_bytes = bytes.fromhex(token)

    if not validate_password_fn(new_password or ""):
        return {"success": False, "error": Errors.WEAK_PASSWORD}, 400

    hashed_token = hashlib.sha256(token_bytes).hexdigest()
    try:
        u = (
            db.session.query(User)
            .filter(User.reset_token == hashed_token)
            .one_or_none()
        )
        if not u:
            return {"success": False, "error": Errors.INVALID_TOKEN}, 401
        if (
            u.reset_token_expiry is None
            or ensure_aware_utc(u.reset_token_expiry) < datetime.now(timezone.utc)
        ):
            return {"success": False, "error": Errors.INVALID_TOKEN}, 401
        salt, hash = hash_password(new_password)
        u.salt = salt
        u.password = hash
        u.reset_token = None
        u.reset_token_expiry = None
        u.last_mail_sent = None
        db.session.commit()
        m.mail_service.send_mail({"email": u.email, "type": "reset_confirmation"})
        return {"success": True}, 200
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return {
            "success": False,
            "error": Errors.SERVER_ERROR,
            "message": str(e),
        }, 500


@auth_bp.get("/verify/<token>")
def verify_user_landing(token):
    data, status = _complete_user_verification(token)
    if data.get("success"):
        redirect_url = _verification_redirect_target()
        return render_template_string(verification_success_template, redirect_url=redirect_url), status
    messages = {
        Errors.INVALID_INPUT: "The verification link is invalid.",
        Errors.INVALID_TOKEN: "The verification link is invalid or has expired. Please request a new email.",
    }
    message = messages.get(
        data.get("error"),
        "We could not verify your account right now. Please try again or contact support.",
    )
    return render_template_string(verification_failure_template, message=message), status


@auth_bp.route("/reset-password/<token>", methods=["GET", "POST"])
def reset_password_landing(token):
    error_message = None
    success_message = None
    alternate_link = None

    if FRONTEND_URL:
        alternate_link = FRONTEND_URL.rstrip("/") + f"/reset/{token}"

    if request.method == "POST":
        password = (request.form.get("password") or "").strip()
        confirm = (request.form.get("confirm") or "").strip()
        if password != confirm:
            error_message = "Passwords do not match. Please try again."
        else:
            data, status = _complete_password_reset(token, password)
            print(data, status)
            if data.get("success"):
                success_message = "Your password has been updated. You may now sign in with the new password."
            else:
                error_lookup = {
                    Errors.INVALID_INPUT: "This reset link is invalid. Please request a new one.",
                    Errors.INVALID_TOKEN: "This reset link is invalid or has expired. Please request a new one.",
                    Errors.WEAK_PASSWORD: "Password must be at least 8 characters and include uppercase, lowercase, number, and symbol.",
                }
                error_message = error_lookup.get(
                    data.get("error"),
                    "We could not update your password right now. Please request a new reset email.",
                )
                if status >= 500 and data.get("error") == Errors.SERVER_ERROR:
                    error_message = "Something went wrong on our side. Please request a new reset email."

    return render_template_string(reset_password_template,
        error_message=error_message,
        success_message=success_message,
        alternate_link=alternate_link,
    )

@auth_bp.post("/api/generate_reset")
def generate_reset():
    try:
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=generate_reset_schema)
        email = data.get("email") or ""
        secqs = data.get("secqs") or None
        ret = db.session.query(User).filter(User.email == email).options(joinedload(User.security_questions)).all()
        print("here", ret, email)
        if len(ret) == 0:
            return jsonify({"success": False, "error": Errors.UNAUTHORIZED}), 401
        u = ret[0]
        if u.last_mail_sent is not None and u.last_mail_sent + SEND_EMAIL_DELTA > datetime.now(timezone.utc):
            return jsonify({"success": False, "error": Errors.TRY_AGAIN_LATER}), 400
        is_secqs= False
        if email.endswith("@test.com"):
            # for test emails, security questions are mandatory
            if secqs is None or compare_secqs(u, secqs) == False:
                return jsonify({"success": False, "error": Errors.INVALID_SECURITY_QUESTIONS}), 400
            is_secqs= True
        unique_token = get_unique_token(u.email)
        u.reset_token = hashlib.sha256(unique_token).hexdigest()
        u.reset_token_expiry = datetime.now(timezone.utc)+timedelta(hours=24)
        if not is_secqs:
            u.last_mail_sent = datetime.now(timezone.utc)
        db.session.commit()
        if is_secqs:
            return jsonify({"success": True, "token": unique_token.hex()})
        else:
            m.mail_service.send_mail({"email": u.email, "token": unique_token.hex(), "type":"reset"})
            return jsonify({"success": True})
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@auth_bp.post("/api/reset_password/<token>")
def reset_password(token):
    try:
        data = request.get_json(force=True, silent=True) or {}
        new_password = data.get("password") or ""
        result, status = _complete_password_reset(token, new_password)
        return jsonify(result), status
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500



@auth_bp.get("/api/get_security_questions")
@require_session
def security_questions_user():
    try:
        ret = db.session.query(User).filter(User.id == session["id"]).options(joinedload(User.security_questions, innerjoin=True)).all()
        if len(ret) == 0:
            return jsonify({"success": False, "error": Errors.USER_DELETED}), 401
        u = ret[0]
        db.session.commit()
        return jsonify({"success": True, "secqs": [q.question for q in u.security_questions]})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@auth_bp.get("/api/resend_verification_email")
@require_session
def resend_verification_email():
    try:
        ret = db.session.query(User).filter(User.id == session["id"]).all()
        if len(ret) == 0:
            session.pop("id", None)
            return jsonify({"success": False, "error": Errors.USER_DELETED}), 401
        u = ret[0]
        if u.state != "pending":
            return jsonify({"success": False, "error": Errors.ALREADY_ACTIVE}), 400
        if u.last_mail_sent is None:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        if ensure_aware_utc(u.last_mail_sent) + SEND_EMAIL_DELTA > datetime.now(timezone.utc):
            return jsonify({"success": False, "error": Errors.TRY_AGAIN_LATER}), 400
        unique_token = get_unique_token(u.email)
        u.verification_token = hashlib.sha256(unique_token).hexdigest() # no need for salt here since, unique token is already complex
        u.verification_token_expiry = datetime.now(timezone.utc)+timedelta(hours=24)
        u.last_mail_sent = datetime.now(timezone.utc)
        db.session.commit()
        m.mail_service.send_mail({"email": u.email, "token": unique_token.hex(), "type":"verification"})
        return jsonify({"success": True})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@auth_bp.post("/api/check_password")
def check_password():
    try:
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=check_password_schema)
        if validate_password_fn(data["password"]):
            return jsonify({"success": True})
        else:
            return jsonify({"success": False, "error": Errors.WEAK_PASSWORD})
    except Exception as e:
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500
