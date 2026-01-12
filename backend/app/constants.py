from datetime import timedelta
import os
import secrets

SEND_EMAIL_DELTA = timedelta(minutes=1)
FRONTEND_URL = os.getenv("FRONTEND_URL")
WEBHOST = os.getenv("WEBHOST", "http://localhost:5000")
SECRET_KEY = os.getenv("SECRET_KEY")
if SECRET_KEY is None or SECRET_KEY == "":
    SECRET_KEY = secrets.token_hex(32)
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+psycopg2://postgres:postgres@localhost:5432/amm")
GOOGLE_OAUTH_CLIENT_SECRETS = os.getenv("GOOGLE_OAUTH_CLIENT_SECRETS", "credentials.json")
GOOGLE_TOKEN_FILE = os.getenv("GOOGLE_TOKEN_FILE", "token.json")
GOOGLE_SCOPES = ["https://www.googleapis.com/auth/gmail.send"]
BOT_URL = os.getenv("BOT_URL", "http://localhost:3000")
_cors_default = os.getenv("CORS_ALLOW_ORIGINS", "http://127.0.0.1:5111,http://localhost:5111,http://127.0.0.1:5173,http://localhost:5173")
CORS_ALLOW_ORIGINS = [origin.strip() for origin in _cors_default.split(",") if origin.strip()]
