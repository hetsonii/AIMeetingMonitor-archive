
add_meeting_schema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "link": {
      "type": "string",
      "format": "uri",
      "minLength": 5
    },
    "title": {
      "type": "string",
      "minLength": 1,
    },
    "description": {
      "type": "string",
    },
    "start_time": {
      "type": "string",
    },
    "end_time": {
      "type": "string",
    },
    "add_to_calendar": {
      "type": "boolean",
      "default": False
    }
  },
  "required": ["link", "title", "description","start_time", "end_time"],
  "additionalProperties": False
}

delete_meeting_schema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "type": ["integer", "string"],
    }
  },
  "required": ["id"],
  "additionalProperties": False
}

update_meeting_schema = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "id": {
      "type": "integer",
    },
    "link": {
      "type": "string",
      "format": "uri",
      "minLength": 5
    },
    "title": {
      "type": "string",
      "minLength": 1,
    },
    "description": {
      "type": "string",
    },
    "start_time": {
      "type": "string",
    },
    "end_time": {
      "type": "string",
    }
  },
  "required": ["id"],
  "additionalProperties": False
}
