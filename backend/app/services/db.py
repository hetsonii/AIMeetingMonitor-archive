from flask_sqlalchemy import SQLAlchemy

from app.models.base import Base

# Using db here to avoid circular imports
db = SQLAlchemy(model_class=Base)
