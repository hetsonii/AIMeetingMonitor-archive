from functools import wraps
from flask import jsonify, session, Blueprint
from app.errors.errors import Errors

common_bp = Blueprint("common", __name__)

@common_bp.route("/api/health", methods=["GET"])
def health_check():
    """Health check endpoint for monitoring and load balancers."""
    return jsonify({"status": "healthy"}), 200

def require_session(fn):
    @wraps(fn)
    def wrapper(*args, **kwargs):
        if not session.get("id"):
            return jsonify({"success": False, "error": Errors.UNAUTHORIZED}), 401
        return fn(*args, **kwargs)
    return wrapper