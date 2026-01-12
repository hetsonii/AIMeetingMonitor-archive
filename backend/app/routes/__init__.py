from .auth import auth_bp
from .user import user_bp
from .meeting import meeting_bp
from .calendar import calendar_bp
from .common import common_bp

def register_blueprints(app):
    """Register all route blueprints with the Flask app."""
    app.register_blueprint(auth_bp)
    app.register_blueprint(user_bp)
    app.register_blueprint(meeting_bp)
    app.register_blueprint(calendar_bp)
    app.register_blueprint(common_bp)

__all__ = ['register_blueprints', 'auth_bp', 'user_bp', 'meeting_bp', 'calendar_bp', 'common_bp']