import secrets
from app.helpers.security import hash_with_salt
from jsonschema import validate, ValidationError

MIN_PASSWORD_LENGTH = 8

def validate_password_fn(password: str) -> bool:
    import re
    if len(password) < MIN_PASSWORD_LENGTH:
        return False
    if not re.search(r"[A-Z]", password):
        return False
    if not re.search(r"[a-z]", password):
        return False
    if not re.search(r"[0-9]", password):
        return False
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>]", password):
        return False
    return True

def validate_email(email):
    import re
    return re.search(r'[^@]+@[^@]+\.[^@]+', email) is not None

add_user_schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "fullname": {"type": "string"},
        "username": {"type": "string"},
        "password": {"type": "string"},
        "email": {"type": "string", "format": "email"},
        "organization": {"type": "string"},
        "secqs": {
            "type": "array",
            "items": {"$ref": "#/$defs/security_question"}
        }
    },
    "required": ["fullname", "username", "password", "email"],
    "additionalProperties": False,

    "$defs": {
        "security_question": {
            "type": "object",
            "properties": {
                "question": {"type": "string"},
                "answer": {"type": "string"}
            },
            "required": ["question", "answer"],
            "additionalProperties": False
        }
    }
}

update_user_schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "fullname": {"type": "string"},
        "username": {"type": "string"},
        "password": {"type": "string"},
        "email": {"type": "string", "format": "email"},
        "organization": {"type": "string"},
        "secqs_answers": {
            "type": "array",
            "items": {"$ref": "#/$defs/security_question"}
        },
        "secqs": {
            "type": "array",
            "items": {"$ref": "#/$defs/security_question"}
        }
    },
    "required": ["secqs_answers"],
    "additionalProperties": False,

    "$defs": {
        "security_question": {
            "type": "object",
            "properties": {
                "question": {"type": "string"},
                "answer": {"type": "string"}
            },
            "required": ["question", "answer"],
            "additionalProperties": False
        }
    }
}

delete_user_schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "secqs_answers": {
            "type": "array",
            "items": {"$ref": "#/$defs/security_question"}
        }
    },
    "required": ["secqs_answers"],
    "additionalProperties": False,
    "$defs": {
        "security_question": {
            "type": "object",
            "properties": {
                "question": {"type": "string"},
                "answer": {"type": "string"}
            },
            "required": ["question", "answer"],
            "additionalProperties": False
        }
    }
}

check_security_answers_schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "secqs_answers": {
            "type": "array",
            "items": {"$ref": "#/$defs/security_question"}
        }
    },
    "required": ["secqs_answers"],
    "additionalProperties": False,
    "$defs": {
        "security_question": {
            "type": "object",
            "properties": {
                "question": {"type": "string"},
                "answer": {"type": "string"}
            },
            "required": ["question", "answer"],
            "additionalProperties": False
        }
    }
}

check_password_schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "password": {
            "type": "string",
        }
    },
    "required": ["password"],
    "additionalProperties": False,
}
