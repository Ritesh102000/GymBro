from worker.security import scan_text


def test_contact_indicators_are_detected_without_returning_values() -> None:
    finding = scan_text("Email coach@example.com or call +91 9876543210")
    assert finding.categories == ("email", "phone")
    assert len(finding.spans) == 2


def test_normal_training_text_is_allowed() -> None:
    assert scan_text("Three sets of controlled squats").categories == ()
