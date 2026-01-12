login_schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "password": {"type": "string"},
        "email": {"type": "string", "format": "email"},
    },
    "required": ["password", "email"],
    "additionalProperties": False
}

generate_reset_schema = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "type": "object",
    "properties": {
        "email": {"type": "string", "format": "email"},
        "secqs": {
            "type": "array",
            "items": {"$ref": "#/$defs/security_question"}
        }
    },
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
    },
    "required": ["email"],
    "additionalProperties": False
}