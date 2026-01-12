from datetime import datetime, timedelta, timezone
import os
import traceback
import threading
from flask import Blueprint, request, jsonify, session
from flask import current_app
from sqlalchemy import desc, text, inspect
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import joinedload

from app.helpers.response import ensure_aware_utc, get_meetings_in_range, highlight_as_dict
from app.models.highlight import Highlight
from app.routes.common import require_session
from app.models import User, Meeting, CalendarItem
from app.helpers import *
from app.errors import Errors
from app.validators import *
from jsonschema import validate
from app.services.db import db
from sqlalchemy import text, inspect
from app.models.participant import Participant
# Create Blueprint
meeting_bp = Blueprint('meeting', __name__)

def _detect_platform(link: str | None) -> str:
    if not link:
        return "Other"
    url = link.lower()
    if "zoom" in url:
        return "Zoom"
    if "meet.google" in url or "meet." in url:
        return "Google Meet"
    if "teams." in url or "microsoft" in url:
        return "Teams"
    if "slack" in url:
        return "Slack"
    if "discord" in url:
        return "Discord"
    if "livekit" in url:
        return "LiveKit"
    return "Other"

@meeting_bp.post("/api/add_meeting")
@require_session
def add_meeting():
    try:
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=add_meeting_schema)
        u = db.session.query(User).filter(User.id == session["id"]).all()
        if len(u) == 0:
            session.pop("id", None)
            return jsonify({"success": False, "error": Errors.USER_DELETED}), 401
        u = u[0]
        # parse the start_time string as datetime
        meeting = Meeting(owner_user=u, link=data["link"], title=data["title"], 
                          description=data["description"], 
                          start_time=datetime.fromisoformat(data["start_time"]),
                          end_time=datetime.fromisoformat(data["end_time"])
                        )
        if ensure_aware_utc(meeting.start_time) >= ensure_aware_utc(meeting.end_time):
            return jsonify({"success": False, "error": Errors.INVALID_DATE_RANGE}), 400
        meeting.state = 'scheduled'
        db.session.add(meeting)
        if data.get("add_to_calendar", False):        
            c = CalendarItem(meeting=meeting, item_type="meeting")
            db.session.add(c)
        db.session.commit()
        return jsonify({"success": True, "meeting_id": meeting.id})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@meeting_bp.get("/api/meeting_status")
@require_session
def get_meeting_status():
    """Lightweight endpoint to return only meeting status"""
    try:
        meeting_id = request.args.get("id", None)
        if not meeting_id:
            return jsonify({"success": False, "error": "Meeting ID is required"}), 400
        
        meeting = db.session.query(Meeting).filter(
            Meeting.id == meeting_id, 
            Meeting.owner == session["id"]
        ).first()
        
        if not meeting:
            return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 404
        
        return jsonify({
            "success": True, 
            "id": meeting.id,
            "state": meeting.state,
            "title": meeting.title
        })
    except Exception as e:
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@meeting_bp.get("/api/get_meetings")
@require_session
def get_meetings():
    try:
        days = int(request.args.get("days", 0))
        start_date = request.args.get("start_date", None)
        end_date = request.args.get("end_date", None)
        state = request.args.get("type", None)
        id = request.args.get("id", None)
        print("hello", session["id"])
        if id is not None:
            q = db.session.query(Meeting).filter(Meeting.id == id, Meeting.owner == session["id"]).all()
            if len(q) == 0:
                return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 400
            return jsonify({"success": True, "meetings": [meeting_as_dict(q[0], True)]})
        q = get_meetings_in_range(days, start_date, end_date, state).all()
        return jsonify({"success": True, "meetings": [meeting_as_dict(m, True) for m in q]})
    except Exception as e:
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@meeting_bp.get("/api/get_stats")
@require_session
def get_stats():
    try:
        start_date = request.args.get("start_date", None)
        end_date = request.args.get("end_date", None)
        days = int(request.args.get("days", 0))
        state = request.args.get("state", None)
        q = get_meetings_in_range(days, start_date, end_date, state).all()
        counts = {
            'total_meetings': len(q),
            'highlights': {}
        }
        open_items = 0
        overdue_items = 0
        now = datetime.now(timezone.utc)
        for m in q:
            for h in m.highlights:
                h_type = h.highlight_type
                if h_type not in counts['highlights']:
                    counts['highlights'][h_type] = 0
                counts['highlights'][h_type] += 1
                if h_type == "action_item":
                    status = (h.status or "open").lower()
                    if status != "done":
                        open_items += 1
                        due_ts = ensure_aware_utc(h.highlight_time)
                        if due_ts and due_ts < now:
                            overdue_items += 1
        counts['total_action_items'] = counts['highlights'].get('action_item', 0)
        counts['total_decisions'] = counts['highlights'].get('decision', 0)
        counts['open_action_items'] = open_items
        counts['overdue_action_items'] = overdue_items
        counts['success'] = True
        return jsonify(counts)
    except Exception as e:
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@meeting_bp.get("/api/mood_trend")
@require_session
def mood_trend():
    """Return recent meeting sentiments for the current user."""
    try:
        days = int(request.args.get("days", 30))
        limit = int(request.args.get("limit", 20))
    except Exception:
        return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400

    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=days)

    meetings = (
        db.session.query(Meeting)
        .filter(Meeting.owner == session["id"])
        .all()
    )

    trend = []
    for m in meetings:
        ts = m.start_time or m.created_at
        if ts is None:
            continue
        aware_ts = ensure_aware_utc(ts)
        if aware_ts < cutoff:
            continue
        trend.append(
            {
                "meetingId": str(m.id),
                "title": m.title,
                "startTime": aware_ts.isoformat(),
                "sentiment": m.sentiment or "neutral",
                "sentimentScore": m.sentiment_score or 0.5,
            }
        )

    trend = sorted(trend, key=lambda x: x["startTime"], reverse=True)[:limit]
    return jsonify({"success": True, "items": trend})


def _build_highlights_payload(highlight_type=None):
    query = (
        db.session.query(Highlight)
        .join(Highlight.meeting)
        .filter(
            Meeting.owner == session["id"],
        )
    )
    if highlight_type:
        query = query.filter(Highlight.highlight_type == highlight_type)
    highlights = query.options(
                joinedload(Highlight.meeting),
                joinedload(Highlight.participants),
            ).order_by(Highlight.highlight_time.desc()).all()
    results = []
    for h in highlights:
        owner = ", ".join(filter(None, (p.name for p in h.participants))) or "Unassigned"
        results.append(
            {
                "id": str(h.id),
                "meetingId": str(h.meeting_id),
                "type": h.highlight_type,
                "description": h.description or "",
                "owner": owner,
                "dueTs": h.highlight_time.isoformat() if h.highlight_time else None,
                "priority": h.priority,
                "status": getattr(h, "status", None) or "open",
                "sourceSegmentIds": [val for val in [h.transcript_from, h.transcript_to] if val],
            }
        )
    return results


@meeting_bp.get("/api/dashboard")
@require_session
def dashboard_summary():
    try:
        start_date = request.args.get("from")
        end_date = request.args.get("to")
        meetings = get_meetings_in_range(0, start_date, end_date, None).all()

        def _ts(meeting: Meeting):
            for dt in (meeting.start_time, meeting.created_at):
                aware = ensure_aware_utc(dt)
                if aware:
                    return aware
            return datetime.min.replace(tzinfo=timezone.utc)

        meetings = sorted(meetings, key=_ts, reverse=True)

        total_meetings = len(meetings)
        highlights = {}
        now = datetime.now(timezone.utc)
        seven_days_ago = now - timedelta(days=7)
        open_action_items = 0
        overdue_action_items = 0
        decisions_this_week = 0
        for meeting in meetings:
            for highlight in meeting.highlights:
                h_type = highlight.highlight_type
                if h_type not in highlights:
                    highlights[h_type] = []
                highlights[h_type].append((meeting, highlight))
                if h_type == "action_item":
                    status = (highlight.status or "open").lower()
                    if status != "done":
                        open_action_items += 1
                        due_ts = ensure_aware_utc(highlight.highlight_time)
                        if due_ts and due_ts < now:
                            overdue_action_items += 1
                if h_type == "decision":
                    decision_ts = ensure_aware_utc(highlight.highlight_time) or ensure_aware_utc(meeting.start_time)
                    if decision_ts and decision_ts >= seven_days_ago:
                        decisions_this_week += 1

        kpis = {
            "totalMeetings": total_meetings,
            "highlights": {k: len(v) for k, v in highlights.items()},
            "openActionItems": open_action_items,
            "overdueActionItems": overdue_action_items,
            "decisionsThisWeek": decisions_this_week,
        }

        upcoming = []
        for meeting in meetings:
            start_ts = ensure_aware_utc(meeting.start_time)
            if start_ts and start_ts >= now:
                upcoming.append(
                    {
                        "id": str(meeting.id),
                        "title": meeting.title,
                        "start": start_ts.isoformat(),
                        "platform": _detect_platform(meeting.link),
                    }
                )
        upcoming = sorted(upcoming, key=lambda entry: entry["start"])[:3]

        recent_highlights = {}
        for h_type, highlight_list in highlights.items():
            sorted_highlights = sorted(highlight_list, key=lambda mh: _ts(mh[0]), reverse=True)
            recent_highlights[h_type] = []
            for meeting, highlight in sorted_highlights[:5]:
                owner = ", ".join(filter(None, (p.name for p in highlight.participants))) or "Unassigned"
                created_ts = (
                    ensure_aware_utc(meeting.start_time).isoformat()
                    if meeting.start_time
                    else datetime.now(timezone.utc).isoformat()
                )
                recent_highlights[h_type].append(
                    {
                        "id": str(highlight.id),
                        "meetingId": str(meeting.id),
                        "type": h_type,
                        "description": highlight.description or "",
                        "owner": owner,
                        "dueTs": highlight.highlight_time.isoformat() if highlight.highlight_time else None,
                        "status": getattr(highlight, "status", None) or "open",
                        "priority": highlight.priority,
                        "createdAt": created_ts,
                    }
                )

        recent_summaries = []
        for meeting in meetings[:3]:
            if meeting.summary:
                recent_summaries.append(
                    {
                        "meetingId": str(meeting.id),
                        "title": meeting.title,
                        "summaryShort": meeting.summary[:180],
                    }
                )

        return jsonify(
            {
                "kpis": kpis,
                "upcomingMeetings": upcoming,
                "recentHighlights": recent_highlights,
                "recentSummaries": recent_summaries,
            }
        )
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@meeting_bp.get("/api/get_highlights")
@require_session
def get_highlights():
    n = request.args.get("n", 5)
    given_type = request.args.get("type", None)
    try:
        q = db.session.query(Highlight).join(Highlight.meeting).filter(
                Meeting.owner == session["id"],
            ).order_by(
                desc(Highlight.id)
            ).options(
                joinedload(Highlight.meeting),
                joinedload(Highlight.participants),         
            ).limit(n)
        if given_type is not None:
            q = q.filter(Highlight.highlight_type == given_type)
        return jsonify({"success": True, "highlights": [highlight_as_dict(h) for h in q]})
    except Exception as e:
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@meeting_bp.post("/api/delete_meeting")
@require_session
def delete_meeting():
    try:        
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=delete_meeting_schema)
        try:
            meeting_id = int(data.get("id"))
        except Exception:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        meetings = db.session.query(Meeting).filter(Meeting.id == meeting_id, Meeting.owner == session["id"]).all()
        if len(meetings) == 0:
            return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 400
        meeting = meetings[0]
        if meeting.state == 'in_progress':
            return jsonify({"success": False, "error": Errors.MEETING_BUSY}), 400
        db.session.delete(meeting)
        db.session.commit()
        return jsonify({"success": True})
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@meeting_bp.post("/api/update_meeting")
@require_session
def update_meeting():
    try:        
        data = request.get_json(force=True, silent=True)
        validate(instance=data, schema=update_meeting_schema)
        meetings = db.session.query(Meeting).filter(Meeting.id == data.get("id"), Meeting.owner == session["id"]).all()
        if len(meetings) == 0:
            return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 400
        meeting = meetings[0]
        if meeting.state == 'in_progress':
            return jsonify({"success": False, "error": Errors.MEETING_BUSY}), 400
        if data.get("link"):
            meeting.link = data["link"]
        if data.get("title"):
            meeting.title = data["title"]
        if data.get("description"):
            meeting.description = data["description"]
        if data.get("start_time"):
            meeting.start_time = datetime.fromisoformat(data["start_time"])
            meeting.end_time = datetime.fromisoformat(data["end_time"])
            if ensure_aware_utc(meeting.start_time) >= ensure_aware_utc(meeting.end_time):
                return jsonify({"success": False, "error": Errors.INVALID_DATE_RANGE}), 400   
        db.session.commit()
        return jsonify({"success": True})
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@meeting_bp.get("/api/highlights", endpoint="meeting_highlights_list")
@require_session
def list_highlights_by_type():
    try:
        highlight_type = request.args.get("type", None)
        highlights = _build_highlights_payload(highlight_type)
        return jsonify(highlights)
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@meeting_bp.get("/api/join_meeting")
@require_session
def join_meeting():
    try:
        meeting_id = request.args.get("id", None)
        if meeting_id is None:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        meetings = db.session.query(Meeting).filter(Meeting.id == meeting_id, Meeting.owner == session["id"]).all()
        if len(meetings) == 0:
            return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 400
        meeting = meetings[0]
        meeting_id_copy = meeting.id
        
        # Run do_start in background thread with new session
        def run_start():
            import app.helpers.common
            from app.constants import DATABASE_URL
            from sqlalchemy import create_engine
            from sqlalchemy.orm import sessionmaker
            
            # Create a new engine and session from scratch
            thread_engine = create_engine(DATABASE_URL, echo=False)
            Session = sessionmaker(bind=thread_engine)
            thread_session = Session()
            try:
                meeting_obj = thread_session.query(Meeting).filter(Meeting.id == meeting_id_copy).first()
                if meeting_obj:
                    app.helpers.common.do_start(thread_session, meeting_obj, True)
                thread_session.commit()
            except Exception as e:
                thread_session.rollback()
                print(f"Error in do_start thread: {e}")
                traceback.print_exc()
            finally:
                thread_session.close()
                thread_engine.dispose()
        
        thread = threading.Thread(target=run_start)
        thread.daemon = True
        thread.start()
        
        return jsonify({"success": True})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@meeting_bp.get("/api/leave_meeting")
@require_session
def leave_meeting():
    try:
        meeting_id = request.args.get("id", None)
        if meeting_id is None:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        meetings = db.session.query(Meeting).filter(Meeting.id == meeting_id, Meeting.owner == session["id"]).all()
        if len(meetings) == 0:
            return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 400
        meeting = meetings[0]
        meeting_id_copy = meeting.id
        
        # Run do_stop in background thread with new session
        def run_stop():
            import app.helpers.common
            from app.constants import DATABASE_URL
            from sqlalchemy import create_engine
            from sqlalchemy.orm import sessionmaker
            
            # Create a new engine and session from scratch
            thread_engine = create_engine(DATABASE_URL, echo=False)
            Session = sessionmaker(bind=thread_engine)
            thread_session = Session()
            try:
                meeting_obj = thread_session.query(Meeting).filter(Meeting.id == meeting_id_copy).first()
                if meeting_obj:
                    app.helpers.common.do_stop(thread_session, meeting_obj)
                thread_session.commit()
            except Exception as e:
                thread_session.rollback()
                print(f"Error in do_stop thread: {e}")
                traceback.print_exc()
            finally:
                thread_session.close()
                thread_engine.dispose()
        
        thread = threading.Thread(target=run_stop)
        thread.daemon = True
        thread.start()
        
        return jsonify({"success": True})
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@meeting_bp.post("/api/delete_highlight")
@require_session
def delete_highlight():
    try:
        data = request.get_json(force=True, silent=True)
        if not data or "id" not in data:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        
        highlight_id = data["id"]
        highlight = db.session.query(Highlight).join(Highlight.meeting).filter(
            Highlight.id == highlight_id,
            Meeting.owner == session["id"]
        ).first()
        
        if not highlight:
            return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 400
        
        db.session.delete(highlight)
        db.session.commit()
        return jsonify({"success": True})
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@meeting_bp.post("/api/update_highlight")
@require_session
def update_highlight():
    try:
        data = request.get_json(force=True, silent=True)
        if not data or "id" not in data:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        
        highlight_id = data["id"]
        highlight = db.session.query(Highlight).join(Highlight.meeting).filter(
            Highlight.id == highlight_id,
            Meeting.owner == session["id"]
        ).first()
        
        if not highlight:
            return jsonify({"success": False, "error": Errors.INVALID_HIGHLIGHT}), 400
        
        # Update fields if provided
        if "description" in data:
            highlight.description = data["description"]
        if "highlight_type" in data:
            highlight.highlight_type = data["highlight_type"]
        if "highlight_time" in data and data["highlight_time"]:
            highlight.highlight_time = datetime.fromisoformat(data["highlight_time"])
        if "transcript_from" in data:
            highlight.transcript_from = data["transcript_from"]
        if "transcript_to" in data:
            highlight.transcript_to = data["transcript_to"]
        if "summary_from" in data:
            highlight.summary_from = data["summary_from"]
        if "summary_to" in data:
            highlight.summary_to = data["summary_to"]
        if "status" in data:
            highlight.status = data["status"]
        if "participants" in data:
            highlight.participants = []
            for pid in data["participants"]:
                participant = db.session.query(Participant).filter(Participant.id == pid, Participant.meeting_id == highlight.meeting_id).first()
                if participant:
                    highlight.participants.append(participant)
                else:
                    raise Exception(f"Participant with id {pid} not found")         
        db.session.commit()
        return jsonify({"success": True, "highlight": highlight_as_dict(highlight)})
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500


@meeting_bp.post("/api/add_highlight")
@require_session
def add_highlight():
    try:
        data = request.get_json(force=True, silent=True)
        if not data or "meeting_id" not in data:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
        
        meeting_id = data["meeting_id"]
        meeting = db.session.query(Meeting).filter(
            Meeting.id == meeting_id,
            Meeting.owner == session["id"]
        ).first()
        
        if not meeting:
            return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 400
        
        # Create new highlight
        highlight = Highlight(meeting=meeting)
        
        # Set required fields
        if "description" in data:
            highlight.description = data["description"]
        if "highlight_type" in data:
            highlight.highlight_type = data["highlight_type"]
        else:
            return jsonify({"success": False, "error": Errors.INVALID_INPUT}), 400
            
        # Set optional fields
        if "highlight_time" in data and data["highlight_time"]:
            highlight.highlight_time = datetime.fromisoformat(data["highlight_time"])
        if "transcript_from" in data:
            highlight.transcript_from = data["transcript_from"]
        if "transcript_to" in data:
            highlight.transcript_to = data["transcript_to"]
        if "summary_from" in data:
            highlight.summary_from = data["summary_from"]
        if "summary_to" in data:
            highlight.summary_to = data["summary_to"]
        
        db.session.add(highlight)
        db.session.flush()  # Get the ID for participant associations
        
        # Handle participants if provided
        if "participants" in data:
            for pid in data["participants"]:
                participant = db.session.query(Participant).filter(Participant.id == pid, Participant.meeting_id == meeting_id).first()
                if participant:
                    highlight.participants.append(participant)
                else:
                    raise Exception(f"Participant with id {pid} not found")
                    
        db.session.commit()
        return jsonify({"success": True, "highlight": highlight_as_dict(highlight)})
        
    except Exception as e:
        db.session.rollback()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500

@meeting_bp.post("/api/internal/meeting_analysis")
def internal_meeting_analysis():
    import json
    try:
        service_token = current_app.config.get("SERVICE_TOKEN") or os.getenv("SERVICE_TOKEN")
        provided = request.headers.get("X-Service-Token")
        if not service_token or provided != service_token:
            current_app.logger.error("[meeting_analysis] unauthorized: missing/invalid service token")
            return jsonify({"success": False, "error": Errors.UNAUTHORIZED}), 401
        data = request.get_json(force=True, silent=True) or {}
        meeting = None
        if data.get("recording_session_id", None):
            meeting = (
                db.session.query(Meeting)
                .filter(Meeting.recording_session_id == data["recording_session_id"])
                .first()
            )
        elif data.get("id", None):
            meeting = (
                db.session.query(Meeting)
                .filter(Meeting.id == data["id"])
                .first()
            )
        if not meeting:
            current_app.logger.error(f"[meeting_analysis] meeting not found")
            return jsonify({"success": False, "error": Errors.MEETING_NOT_FOUND}), 404
        
        # Clear existing participants and highlights
        for p in meeting.participants:
            db.session.delete(p)
        for h in meeting.highlights:
            db.session.delete(h)
        if data.get("error", None):
            meeting.state = "completed_error"
            meeting.updated_at = datetime.now(timezone.utc)
            db.session.commit()
            return jsonify({"success": True,}), 200
        # Add participants
        participants_created = 0
        for p_data in data.get("participants", []):
            participant = Participant(
                meeting=meeting,
                name=p_data.get("name")
            )
            if p_data.get("joined_at"):
                participant.joined_at = p_data["joined_at"]

            if p_data.get("left_at"):
                participant.left_at = p_data["left_at"]

            participant.small_summary = p_data.get("small_summary", None)
            participant.participation_percent = p_data.get("participation_percent", None)
            participant.role = p_data.get("role", None)
            db.session.add(participant)
            participants_created += 1
        
        db.session.flush()  # Get participant IDs for highlight associations
        
        # Build participant lookup by name for assigned_to
        participant_by_name = {p.name: p for p in meeting.participants}
        
        # Add highlights
        highlights_created = 0
        for item in data.get("highlights", []):
            highlight = Highlight(meeting=meeting)
            highlight.highlight_type = item.get("type")
            highlight.description = item.get("description")
            
            if "highlight_time" in item:
                try:
                    highlight.highlight_time = datetime.fromisoformat(item["highlight_time"])
                except Exception:
                    traceback.print_exc()
            if "transcript_from" in item:
                highlight.transcript_from = item["transcript_from"]
            if "transcript_to" in item:
                highlight.transcript_to = item["transcript_to"]
            if "summary_from" in item:
                highlight.summary_from = item["summary_from"]
            if "summary_to" in item:
                highlight.summary_to = item["summary_to"]
            if "status" in item:
                highlight.status = item["status"]
            if "priority" in item:
                highlight.priority = item["priority"]

            # Associate participants by name
            if item.get("participants"):
                for pname in item["participants"]:
                    if pname in participant_by_name:
                        highlight.participants.append(participant_by_name[pname])
            
            db.session.add(highlight)
            highlights_created += 1
        
        # Update summary/transcript/sentiment
        if "summary" in data:
            meeting.summary = data.get("summary")
        if "sentiment" in data:
            meeting.sentiment = data.get("sentiment")
        if "sentiment_score" in data:
            meeting.sentiment_score = data.get("sentiment_score")
        if "transcript" in data:
            meeting.transcript = data.get("transcript")
        
        meeting.state = "analyzed"
        meeting.updated_at = datetime.now(timezone.utc)
        db.session.commit()
        
        return jsonify({
            "success": True,
        })
    except Exception as e:
        traceback.print_exc()
        db.session.rollback()
        if meeting:
            meeting.state = "completed_error"
            db.session.commit()
        return jsonify({"success": False, "error": Errors.SERVER_ERROR, "message": str(e)}), 500
