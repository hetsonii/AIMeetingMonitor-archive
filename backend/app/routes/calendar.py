from flask import Blueprint, request, jsonify, session
from sqlalchemy import or_
from sqlalchemy.orm import joinedload

from app.routes.common import require_session
from app.models import User, Meeting, CalendarItem, Highlight
from app.helpers import meeting_as_dict, highlight_as_dict
from app.errors import Errors
from app.validators import *
from jsonschema import validate
from app.services.db import db
# Create Blueprint
calendar_bp = Blueprint('calendar', __name__)

@calendar_bp.post("/api/add_calendar_item")
@require_session
def add_to_calendar():
    try:        
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=add_calendar_schema) 
        u = db.session.query(User).filter(User.id == session["id"]).all()
        if len(u) == 0:
            session.pop("id", None)
            return jsonify({"success": False, "error": Errors.USER_DELETED}), 401
        u = u[0]
        id = data['id']
        ctype = data['type']
        if  ctype == "meeting":
            m = db.session.query(Meeting).filter(Meeting.id == id).one()
            c = db.session.query(CalendarItem).filter(CalendarItem.meeting_id == id).all()
            if len(c) > 0:
                return jsonify({"success": False, "error": Errors.ITEM_ALREADY_EXISTS}), 400
            c = CalendarItem(meeting=m, item_type="meeting")
            db.session.add(c)
        elif ctype == "highlight":
            h = db.session.query(Highlight).filter(Highlight.id == id).one()
            c = db.session.query(CalendarItem).filter(CalendarItem.highlight_id == id).all()
            if len(c) > 0:
                return jsonify({"success": False, "error": Errors.ITEM_ALREADY_EXISTS}), 400
            c = CalendarItem(highlight=h, item_type="highlight")
            db.session.add(c)
        else:
            return jsonify({"success": False, "error": Errors.INVALID_TYPE}), 400
        db.session.commit()
        return jsonify({"success": True})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@calendar_bp.get("/api/get_calendar_items")
@require_session
def get_calendar_items():
    try:
        c = db.session.query(CalendarItem).options(
            joinedload(CalendarItem.meeting).joinedload(Meeting.owner_user),
            joinedload(CalendarItem.highlight).joinedload(Highlight.meeting),
        ).where(
            or_(
                CalendarItem.meeting.has(Meeting.owner == session["id"]),
                CalendarItem.highlight.has(Highlight.meeting.has(Meeting.owner == session["id"]))
            )
        ).order_by(CalendarItem.created_at.desc()).all()
        ret = []
        for item in c:
            if item.item_type == "meeting":
                ret.append({
                    "id": item.id,
                    "item_type": "meeting",
                    "meeting": meeting_as_dict(item.meeting)
                })
            elif item.item_type == "highlight":
                # Allow all highlight types in calendar
                ret.append({
                    "id": item.id,
                    "type": "highlight",
                    "highlight": highlight_as_dict(item.highlight)
                })
        db.session.commit()
        return jsonify({"success": True, "items": ret})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@calendar_bp.post("/api/delete_calendar_item")
@require_session
def delete_calendar_item():
    try:
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=delete_calendar_schema)
        id = data["id"]
        c = db.session.query(CalendarItem).filter(CalendarItem.id == id).all()
        if len(c) == 0:
            return jsonify({"success": False, "error": Errors.ITEM_NOT_FOUND}), 400
        c = c[0]
        db.session.delete(c)
        db.session.commit()
        return jsonify({"success": True})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500