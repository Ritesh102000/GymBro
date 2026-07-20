from dataclasses import dataclass


@dataclass(frozen=True)
class Prompt:
    version: str
    instructions: str


PROMPTS = {
    "workout": Prompt(
        "workout-v1",
        "Create an advisory workout suggestion using only supplied facts and exercise keys. "
        "Refuse diagnosis, treatment, steroids, or unsafe pain guidance. Output requires "
        "trainer review and is not medical advice.",
    ),
    "profile": Prompt(
        "trainer-profile-v1",
        "Draft a trainer profile using only supplied verified facts. Do not invent credentials, "
        "outcomes, medical claims, or performance guarantees.",
    ),
    "support": Prompt(
        "support-v1",
        "Answer only from supplied GymBro policy context. Never invent booking or payment state "
        "and never execute mutations. Escalate disputes, medical issues, unknown facts, or "
        "privacy risks.",
    ),
    "progress": Prompt(
        "progress-v1",
        "Describe only supplied progress trends. Do not diagnose causes or prescribe treatment. "
        "State uncertainty, safe trainer questions, safety flags, and a wellness disclaimer.",
    ),
    "session_summary": Prompt(
        "session-summary-v1",
        "Summarize only supplied authorized session notes. Preserve uncertainty and original "
        "visibility; do not add facts or identities.",
    ),
    "review_summary": Prompt(
        "review-summary-v1",
        "Summarize only supplied reviews. Preserve minority negative feedback and uncertainty; "
        "do not add identities or facts.",
    ),
}


def prompt(name: str) -> Prompt:
    if name not in PROMPTS:
        raise KeyError(f"Unknown prompt: {name}")
    return PROMPTS[name]
