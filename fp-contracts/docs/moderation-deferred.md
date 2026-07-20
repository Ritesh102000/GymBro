# AI moderation scope

AI text and image moderation are intentionally deferred at the owner's request. The AI gateway
contract contains no moderation operation and the gateway exposes no moderation route. This does
not remove deterministic safety boundaries: backend chat still blocks direct contact indicators,
and the media worker still performs byte validation, OCR/contact/PII and QR checks, metadata
stripping, and private quarantine decisions. Adding AI moderation later requires a new contract,
privacy review, attested redacted derivatives, evaluation gates, and an explicit release decision.
