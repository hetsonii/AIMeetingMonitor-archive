add_calendar_schema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "type": "integer",
    },
    "type": {
        "type": "string",
    }
  },
  "required": ["id", "type"],
  "additionalProperties": False
}

delete_calendar_schema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "type": "integer",
    },
  },
  "required": ["id"],
  "additionalProperties": False
}