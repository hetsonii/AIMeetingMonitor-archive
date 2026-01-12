import secrets
import hashlib
from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify, session
from jsonschema import validate
from sqlalchemy.orm import joinedload
from sqlalchemy.exc import IntegrityError
import traceback

from app.models import User, SecurityQuestion
from app.helpers import hash_with_salt
from app.errors import Errors
from app.routes.common import require_session
from app.validators import *
from app.helpers.security import *
from app.services.db import db
import app.services.mail as m
from app.constants import SEND_EMAIL_DELTA

# Create Blueprint
user_bp = Blueprint('user', __name__)

@user_bp.put("/api/create_user")
def create_user():
    try:
        data = request.get_json(force=True)
        validate(instance=data, schema=add_user_schema)
        secqs = data.get("secqs", [])
        if len(secqs):
            add_hash_to_secqs(data["secqs"])
        if not validate_email(data["email"]):
            return jsonify({"success": False, "message":Errors.INVALID_EMAIL}), 400
        if not validate_password_fn(data["password"]):
            return jsonify({"success": False, "error": Errors.WEAK_PASSWORD}), 400
        salt,pwd_hash = hash_password(data["password"])
        u = User(
            username=data["username"],
            fullname=data["fullname"],
            organization=data.get("organization"),
            email=data["email"],
            salt=salt,
            password=pwd_hash
        )
        if data["email"].endswith("@test.com"):
            if not len(secqs):
                return jsonify({"success": False, "error":Errors.INVALID_SECURITY_QUESTIONS}), 400
            u.state = "active"
        else:
            u.state = "pending"
            unique_token = get_unique_token(data["email"])
            u.verification_token = hashlib.sha256(unique_token).hexdigest() # no need for salt here since, unique token is already complex
            u.verification_token_expiry = datetime.now(timezone.utc)+timedelta(hours=24)
            u.last_mail_sent = datetime.now(timezone.utc)
        for q in secqs:
            u.security_questions.append(SecurityQuestion(question=q["question"], salt=q["salt"], answer_hash=q["answer_hash"]))
        db.session.add(u)
        db.session.commit()
        session["id"] = u.id
        if u.state == "pending":
            m.mail_service.send_mail({"email": u.email, "token": unique_token.hex(), "type":"verification"})
        return jsonify({"success": True, "id": session["id"], "state": u.state})
    except IntegrityError:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.EMAIL_EXISTS}), 409
    except Exception as e:
        traceback.print_exc() 
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@user_bp.post("/api/update_user")
@require_session
def update_user():
    data = request.get_json(force=True)
    validate(instance=data, schema=update_user_schema)
    try:
        ret = db.session.query(User).filter(User.id == session["id"]).options(joinedload(User.security_questions)).all()
        if len(ret) == 0:
            session.pop("id", None)
            return jsonify({"success": False, "error": Errors.USER_DELETED}), 401
        u = ret[0]
        if compare_secqs(u, data["secqs_answers"]) == False:
            return jsonify({"success": False, "error": Errors.INVALID_SECURITY_ANSWERS}), 400
        if data.get("fullname"):
            u.fullname = data["fullname"]
        if data.get("username"):
            u.username = data["username"]
        if data.get("password"):
            if not validate_password_fn(data["password"]):
                db.session.rollback()
                return jsonify({"success": False, "error": Errors.WEAK_PASSWORD}), 400
            u.salt, u.password = hash_password(data["password"])
        if "organization" in data:
            org_value = data.get("organization")
            if isinstance(org_value, str):
                org_value = org_value.strip()
            u.organization = org_value or None
        updated_email = False
        unique_token = None
        if data.get("email"):
            if not validate_email(data["email"]):
                db.session.rollback()
                return jsonify({"success": False, "message":Errors.INVALID_EMAIL}), 400
            prev = u.email
            u.email = data["email"]
            if not u.email.endswith("@test.com") and (prev != u.email):
                if u.last_mail_sent is not None and u.last_mail_sent + SEND_EMAIL_DELTA > datetime.now(timezone.utc):
                    db.session.rollback()
                    return jsonify({"success": False, "error": Errors.TRY_AGAIN_LATER}), 400
                u.state = "pending"
                unique_token = get_unique_token(u.email)
                u.verification_token = hashlib.sha256(unique_token).hexdigest() # no need for salt here since, unique token is already complex
                u.verification_token_expiry = datetime.now(timezone.utc)+timedelta(hours=24)
                u.last_mail_sent = datetime.now(timezone.utc)
                updated_email = True
        secqs = data.get("secqs")
        if secqs is not None:
            add_hash_to_secqs(secqs)
            if u.email.endswith("@test.com") and len(secqs) < 1:
                db.session.rollback()
                return jsonify({"success": False, "error":Errors.INVALID_SECURITY_QUESTIONS}), 400
            u.security_questions = []
            for item in secqs:
                u.security_questions.append(SecurityQuestion(question=item["question"], salt=item["salt"], answer_hash=item["answer_hash"]))
        db.session.commit()
        if updated_email:
            m.mail_service.send_mail({"email": u.email, "token": unique_token.hex(), "type":"verification"})
        return jsonify({"success": True})
    except IntegrityError as e:
        db.session.rollback()
        return jsonify({"success": False, "error":Errors.EMAIL_EXISTS, "message":str(e)}), 409
    except Exception:
        traceback.print_exc()
        db.session.rollback()
        return jsonify({"success": False, "error":Errors.SERVER_ERROR}), 500

@user_bp.delete("/api/delete_user")
@require_session
def delete_user():
    try:
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=delete_user_schema)

        if data is None:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        secqs = data.get("secqs_answers")
        print(session["id"])
        ret = db.session.query(User).filter(User.id == session["id"]).options(joinedload(User.security_questions)).all()
        if len(ret) == 0:
            session.pop("id", None)
            return jsonify({"success": False, "error": Errors.USER_DELETED}), 401
        u = ret[0]
        if compare_secqs(u, secqs) == False:
            return jsonify({"success": False, "error": Errors.INVALID_SECURITY_ANSWERS}), 400
        db.session.delete(u)
        db.session.commit()
        session.pop("id", None)
        return jsonify({"success": True})
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@user_bp.post("/api/check_security_answers")
@require_session
def check_security_answers():
    try:
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=check_security_answers_schema)
        if data is None:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        secqs = data.get("secqs_answers")
        ret = db.session.query(User).filter(User.id == session["id"]).options(joinedload(User.security_questions, innerjoin=True)).all()
        u = ret[0]
        if len(ret) == 0:
            session.pop("id", None)
            return jsonify({"success": False, "error": Errors.USER_DELETED}), 401
        if compare_secqs(u, secqs) == False:
            return jsonify({"success": False, "error": Errors.INVALID_SECURITY_ANSWERS}), 400
        db.session.commit()
        return jsonify({"success": True})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@user_bp.get("/api/user_info")
@require_session
def get_user_information():
    try:
        ret = db.session.query(User).filter(User.id == session["id"]).options(joinedload(User.security_questions, innerjoin=True)).all()
        u = ret[0]
        if len(ret) == 0:
            session.pop("id", None)
            return jsonify({"success": False, "error": Errors.USER_DELETED}), 401
        db.session.commit()
        return jsonify({
            "success": True,
            "id": u.id,
            "username": u.username,
            "fullname": u.fullname,
            "organization": u.organization,
            "email": u.email,
            "state": u.state,
            "security_questions": [q.question for q in u.security_questions]
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500
