import re
from dataclasses import dataclass

PHONE = re.compile(r"(?<!\d)(?:\+?91[-\s]?)?[6-9]\d{9}(?!\d)")
EMAIL = re.compile(r"\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b", re.IGNORECASE)
URL = re.compile(r"(?:https?://|www\.)\S+", re.IGNORECASE)
UPI = re.compile(r"\b[a-z0-9._-]{2,}@[a-z]{2,}\b", re.IGNORECASE)


@dataclass(frozen=True)
class TextFinding:
    categories: tuple[str, ...]
    spans: tuple[tuple[int, int], ...]


def scan_text(text: str) -> TextFinding:
    findings: list[tuple[str, tuple[int, int]]] = []
    for category, pattern in (("phone", PHONE), ("email", EMAIL), ("url", URL), ("upi", UPI)):
        for match in pattern.finditer(text):
            span = match.span()
            if any(span[0] < existing[1] and existing[0] < span[1] for _, existing in findings):
                continue
            findings.append((category, span))
    return TextFinding(
        categories=tuple(sorted({category for category, _ in findings})),
        spans=tuple(span for _, span in findings),
    )
