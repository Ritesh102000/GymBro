from app.redaction import redact


def test_redacts_nested_fields_and_inline_contacts() -> None:
    result = redact({"profile": {"name": "A Person", "notes": "Call 9876543210"}})
    assert result.value["profile"]["name"] == "[REDACTED]"
    assert "9876543210" not in result.value["profile"]["notes"]
    assert result.fields == ("profile.name", "profile.notes:phone")
