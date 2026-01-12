#!/usr/bin/env python


import datetime
import hashlib
import re
import traceback
from time import sleep
import requests
from sqlalchemy import create_engine, select
import json

from websockets.sync.server import serve
from app.scheduler.mail import *
from app.models import *
import os
from sqlalchemy.orm import declarative_base
from app.helpers import hash_with_salt, meeting_as_dict, do_start, do_stop
import secrets
from sqlalchemy.orm import Session, joinedload
from app.constants import *
from sqlalchemy.orm import sessionmaker
from pprint import pprint

import logging
import http.client as http_client
import requests

# Enable HTTP debugging at the http.client level (for urllib3)
http_client.HTTPConnection.debuglevel = 1

# Initialize logging
logging.basicConfig()
# Log everything from requests and urllib3
logging.getLogger("requests").setLevel(logging.DEBUG)
logging.getLogger("urllib3").setLevel(logging.DEBUG)

engine = create_engine(DATABASE_URL, echo=False, future=True)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
)

db_session = SessionLocal()


def handle_web(websocket):
    print("Web connected", websocket.remote_address)
    for message in websocket:
        message = json.loads(message)
        print("Received message:", message)
        if message["type"] == "verification":
            email_queue.put(message)
            resp = json.dumps({"type":"ack", "message":"done"})
        elif message["type"] == "reset":
            email_queue.put(message)
            resp = json.dumps({"type":"ack", "message":"done"})
        elif message["type"] == "reset_confirmation":
            email_queue.put(message)
            resp = json.dumps({"type":"ack", "message":"done"})
        else:
            resp = json.dumps({"type":"error", "message":"invalid message type"})
        print("Sending response:", resp)
        websocket.send(resp)


def handle(websocket):
    ctype = json.loads(websocket.recv())
    if ctype["type"] == "web":
        websocket.send(json.dumps({"type": "hello"}))
        handle_web(websocket)
    else:
        websocket.send(json.dumps({"type":"error", "message":"invalid connection type"}))
        websocket.close()

"""
Go over each meeting
* Check if it shceduled start time is within next 10 minutes
* If yes then send notification to the bot to join the meeting, send meeting id
* Bot updates transcript and summary, get notification from postgres and update client websocket

* Add filters for get requests as mentioned in the stories
* Add persistent sessions

* Add tests for everything
"""

    

def check_meetings_and_notify():
    while True:
        try:
            now = datetime.datetime.now(datetime.timezone.utc)
            meetings = (
                db_session.query(Meeting)
                .filter(
                    Meeting.start_time <= now,
                    Meeting.end_time >= now,
                    Meeting.state == "scheduled",
                )
                .order_by(Meeting.start_time.asc())
                .all()
            )

            if len(meetings) > 0:
                resp = requests.get(BOT_URL+"/api/health")
                if resp.status_code != 200:
                    print("Bot service is down, cannot notify for meetings")
                    pprint(resp.text)
                    sleep(30)
                    continue

            for m in meetings:
                do_start(db_session, m, False)

            meetings = (
                db_session.query(Meeting)
                .filter(
                    Meeting.end_time <= datetime.datetime.now(datetime.timezone.utc), # take time again since previous ops may take time
                    Meeting.state == "in_progress",
                    Meeting.user_override_join == False
                )
                .order_by(Meeting.start_time.asc())
                .all()
            )
            for m in meetings:
                do_stop(db_session, m)
        except Exception as e:
            traceback.print_exc()
        sleep(10)

def run_scheduler():
    start_email_worker()
    meeting_thread = threading.Thread(target=check_meetings_and_notify, daemon=True)
    meeting_thread.start()
    with serve(handle, "localhost", 8765) as server:
        server.serve_forever()

if __name__ == "__main__":
    run_scheduler()
