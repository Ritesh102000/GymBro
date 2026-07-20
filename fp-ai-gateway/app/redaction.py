import re
from dataclasses import dataclass
from typing import Any

PATTERNS = {
    "email": re.compile(r"\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b", re.IGNORECASE),
    "phone": re.compile(r"(?<!\d)(?:\+?91[-\s]?)?[6-9]\d{9}(?!\d)"),
    "url": re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE),
}
SENSITIVE_KEYS = {"email", "phone", "name", "address", "token", "password", "user_id"}


@dataclass(frozen=True)
class Redacted:
    value: dict[str, Any]
    fields: tuple[str, ...]


def redact(data: dict[str, Any]) -> Redacted:
    fields: set[str] = set()

    def visit(value: Any, path: str) -> Any:
        if isinstance(value, dict):
            output: dict[str, Any] = {}
            for key, child in value.items():
                child_path = f"{path}.{key}" if path else key
                if key.lower() in SENSITIVE_KEYS:
                    fields.add(child_path)
                    output[key] = "[REDACTED]"
                else:
                    output[key] = visit(child, child_path)
            return output
        if isinstance(value, list):
            return [visit(child, f"{path}[]") for child in value]
        if isinstance(value, str):
            redacted = value
            for kind, pattern in PATTERNS.items():
                if pattern.search(redacted):
                    fields.add(f"{path}:{kind}")
                    redacted = pattern.sub(f"[REDACTED_{kind.upper()}]", redacted)
            return redacted
        return value

    return Redacted(value=visit(data, ""), fields=tuple(sorted(fields)))
