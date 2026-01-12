import queue
import threading
import traceback
from google.oauth2.credentials import Credentials
from google.auth.transport.requests import Request
from google_auth_oauthlib.flow import InstalledAppFlow
from googleapiclient.discovery import build
from email.message import EmailMessage
from app.helpers import *
import getpass
import hashlib
import json,os
import base64
from app.constants import *


def _build_base_url(host: str) -> str:
    """
    Normalize host to a usable base URL.
    Accepts values with or without scheme; ensures no trailing slash.
    """
    if not host:
        return ""
    host = host.strip()
    if host.startswith(("http://", "https://")):
        return host.rstrip("/")
    return f"http://{host}".rstrip("/")

def gmail_service():
    creds = None
    if os.path.exists(GOOGLE_TOKEN_FILE):
        creds = Credentials.from_authorized_user_file(GOOGLE_TOKEN_FILE, GOOGLE_SCOPES)
    if not creds or not creds.valid:
        if creds and creds.expired and creds.refresh_token:
            creds.refresh(Request())
        else:
            flow = InstalledAppFlow.from_client_secrets_file(GOOGLE_OAUTH_CLIENT_SECRETS, GOOGLE_SCOPES)
            creds = flow.run_local_server(port=0)
        with open(GOOGLE_TOKEN_FILE, "w") as token:
            token.write(creds.to_json())
    return build("gmail", "v1", credentials=creds)

def gmail_service_direct():
    creds = None
    if os.path.exists(GOOGLE_TOKEN_FILE):
        creds = Credentials.from_authorized_user_file(GOOGLE_TOKEN_FILE, GOOGLE_SCOPES)
        if creds.expired and creds.refresh_token:
            creds.refresh(Request())
            with open(GOOGLE_TOKEN_FILE, "w") as token:
                token.write(creds.to_json())
    elif os.path.exists(GOOGLE_TOKEN_FILE+".enc"):
        data = open(GOOGLE_TOKEN_FILE+".enc","rb").read()
        password = getpass.getpass("Enter decryption key for token.json.enc: ")
        creds = Credentials.from_authorized_user_info(json.loads(aes256cbc_decrypt(data, hashlib.sha256(password.encode()).digest())), GOOGLE_SCOPES)
    if not creds:
        raise Exception("No credentials found")
    print("Gmail service created")
    return build("gmail", "v1", credentials=creds)

def send_verification_email(to_email: str, token: str):
    msg = EmailMessage()
    msg["Subject"] = "Welcome to AI Meeting Monitor - Verify your email"
    msg["From"] = os.getenv("SMTP_FROM", "no-reply@example.com")
    msg["To"] = to_email
    base_url = _build_base_url(WEBHOST)
    verify_link = f"{base_url}/verify/{token}" if base_url else f"/verify/{token}"
    msg.set_content(f"Click to verify account on AI Meeting Monitor: {verify_link}")
    msg.add_alternative(f"""
        <html>
          <body>
            <p>Thanks for signing up!</p>
            <p><a href=\"{verify_link}\">Verify your account</a></p>
            <p>If you are not redirected automatically, copy this link into your browser.</p>
          </body>
        </html>
        """,
        subtype="html",
    )
    raw = base64.urlsafe_b64encode(msg.as_bytes()).decode()
    service.users().messages().send(userId="me", body={"raw": raw}).execute()

def send_reset_email(to_email: str, token: str):
    msg = EmailMessage()
    msg["Subject"] = "AI Meeting Monitor - Reset your password"
    msg["From"] = os.getenv("SMTP_FROM", "no-reply@example.com")
    msg["To"] = to_email
    base_url = _build_base_url(WEBHOST)
    reset_link = (
        FRONTEND_URL.rstrip("/") + f"/reset/{token}"
        if FRONTEND_URL
        else f"{base_url}/reset/{token}"
    )
    msg.set_content(
        "Use the link below to choose a new password for your AI Meeting Monitor account.\n\n"
        f"{reset_link}\n\n"
        "If you did not request this change, you can safely ignore this email."
    )
    msg.add_alternative(f"""
        <html>
          <body>
            <p>Use the button below to choose a new password for your AI Meeting Monitor account.</p>
            <p style="margin: 24px 0;">
              <a href="{reset_link}" style="background:#1a73e8;color:#fff;padding:12px 18px;border-radius:6px;text-decoration:none;display:inline-block;">
                Reset password
              </a>
            </p>
            <p>If the button doesn&apos;t work, copy and paste this link into your browser:<br/>
              <a href="{reset_link}">{reset_link}</a>
            </p>
            <p>If you did not request a password reset, you can safely ignore this email.</p>
          </body>
        </html>
        """,
        subtype="html",
    )
    raw = base64.urlsafe_b64encode(msg.as_bytes()).decode()
    service.users().messages().send(userId="me", body={"raw": raw}).execute()

def send_reset_confirmation(to_email: str):
    msg = EmailMessage()
    msg["Subject"] = "AI Meeting Monitor - Your password has been reset"
    msg["From"] = os.getenv("SMTP_FROM", "no-reply@example.com")
    msg["To"] = to_email
    msg.set_content(f"Your password has been reset, if it wasnt you contact the support immediately.")
    msg.add_alternative(f"""
        <html>
          <body>
            <p>Your password has been reset, if it wasnt you contact the support immediately.</p>
          </body>
        </html>
        """,
        subtype="html",
    )
    raw = base64.urlsafe_b64encode(msg.as_bytes()).decode()
    service.users().messages().send(userId="me", body={"raw": raw}).execute()

def email_worker():
    while True:
        job = None
        try:
            job = email_queue.get(block=True)
            print("Processing email job:", job)
            if job["type"] == "verification":
                send_verification_email(job['email'], job['token'])
            elif job["type"] == "reset":
                send_reset_email(job['email'], job['token'])
            elif job["type"] == "reset_confirmation":
                send_reset_confirmation(job['email'])
            job = None
            print("Email job completed", job)
        except Exception:
            if job:
                print("Re-queuing email job due to failure:", job)
                email_queue.put(job)
            traceback.print_exc()

def start_email_worker():
    """
    Start the mail service worker thread.
    """
    worker_thread = threading.Thread(target=email_worker, daemon=True)
    worker_thread.start()
    return worker_thread

if __name__ == "__main__":
    gmail_service()
    exit(0)

email_queue = queue.Queue()
service = gmail_service_direct()




