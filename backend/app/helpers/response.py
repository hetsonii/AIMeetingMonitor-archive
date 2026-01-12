from hashlib import pbkdf2_hmac
from app.models import *
from app.services import db
from sqlalchemy.orm import joinedload
from flask import Blueprint, request, jsonify, session
from datetime import datetime, timezone, timedelta
def highlight_as_dict(highlight: Highlight):
    x = {
        "id": highlight.id,
        "meeting_id": highlight.meeting_id,
        "summary_from": highlight.summary_from,
        "summary_to": highlight.summary_to,
        "trancript_from": highlight.transcript_from,
        "transcript_to": highlight.transcript_to,
        "description": highlight.description,
        "highlight_time": highlight.highlight_time.isoformat() if highlight.highlight_time else None,
        "meeting_time": highlight.meeting.start_time.isoformat(),
        "highlight_type": highlight.highlight_type,
        "participants": [p.id for p in highlight.participants],
        "status": getattr(highlight, "status", None) or "open",
    }
    return x

def participant_as_dict(participant: Participant):
    return {
        "id": participant.id,
        "name": participant.name,
        "joined_at": participant.joined_at,
        "left_at": participant.left_at,
        "participation_percent": participant.participation_percent,
        "role": participant.role,
        "small_summary": participant.small_summary,
        "meeting_id": participant.meeting_id,}

def calendar_item_as_dict(item: CalendarItem):
    return {
        "id": item.id,
        "type": item.item_type,
        "meeting_id": item.meeting_id,
        "highlight_id": item.highlight_id,
        "created_at": item.created_at.isoformat() if item.created_at else None,
        "updated_at": item.updated_at.isoformat() if item.updated_at else None,
    }

def meeting_as_dict(meeting: Meeting, populated=False):
    x = {
        "id": meeting.id,
        "link": meeting.link,
        "title": meeting.title,
        "description": meeting.description,
        "start_time": meeting.start_time.isoformat() if meeting.start_time else None,
        "end_time": meeting.end_time.isoformat() if meeting.end_time else None,
        "created_at": meeting.created_at.isoformat() if meeting.created_at else None,
        "updated_at": meeting.updated_at.isoformat() if meeting.updated_at else None,
        "state": meeting.state,
        "bot_join_time": meeting.bot_join_time,
        "bot_leave_time": meeting.bot_leave_time,
        "transcript": meeting.transcript,
        "summary": meeting.summary,
        "recording_session_id": getattr(meeting, "recording_session_id", None),
        "sentiment": getattr(meeting, "sentiment", None),
        "sentiment_score": getattr(meeting, "sentiment_score", None),
    }
    if populated:
        x.update({
            "participants": [participant_as_dict(p) for p in meeting.participants],
            "highlights": [highlight_as_dict(h) for h in meeting.highlights],
            "calendar_item": calendar_item_as_dict(meeting.calendar_item) if meeting.calendar_item else None,
        })
    return x

def get_meetings_in_range(days, start_date, end_date, state):
    q = db.session.query(Meeting).filter(Meeting.owner == session["id"]).options(joinedload(Meeting.calendar_item), 
                                                                                        joinedload(Meeting.highlights), 
                                                                                        joinedload(Meeting.participants))
    if days and days > 0:
        q = q.filter(Meeting.start_time >= datetime.now(timezone.utc) - timedelta(days=days), 
                     Meeting.start_time <= datetime.now(timezone.utc) + timedelta(days=days))
    if days and days < 0:
        q = q.filter(Meeting.start_time <= datetime.now(timezone.utc) + timedelta(days=abs(days)), 
                     Meeting.start_time >= datetime.now(timezone.utc) - timedelta(days=abs(days)))
    if start_date:
        start_date = datetime.fromisoformat(start_date)
        q = q.filter(Meeting.start_time >= start_date)
    if end_date:
        end_date = datetime.fromisoformat(end_date)
        q = q.filter(Meeting.start_time <= end_date)
    if state:
        q = q.filter(Meeting.state == state)
    return q

def ensure_aware_utc(dt):
    if dt is None:
        return None
    if dt.tzinfo is None:
        # SQLite naive datetime -> treat it as UTC
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)
