# ADR 0008: Permit image AI only for consented, attested, pixel-redacted derivatives

- **Status:** Accepted
- **Decision date:** 2026-07-20
- **Owner:** Privacy, AI Safety, and Media
- **Approvers:** Security, Product Safety, Mobile Engineering, Trust and Safety
- **Review trigger:** Redaction performance changes, a new image purpose/data class is introduced, provider retention changes, or privacy/security review identifies an unacceptable residual risk.

## Context

Progress photos and chat/trainer media can contain EXIF location, names, contact details, QR codes, faces, bystanders, home interiors, documents, health indicators, or other identifying pixels. Removing metadata alone does not redact pixels. Sending original/quarantine media to AI before deterministic safety work would violate data-minimization and consent boundaries.

## Decision

Image AI is opt-in per explicit, versioned purpose. A normal upload, media-processing consent, and AI-processing consent are distinct. Withdrawal stops new nonessential AI processing and triggers the approved retention/deletion workflow; it does not falsify immutable financial/audit history.

All uploads enter a private quarantine location. Before any AI request, `fp-media-worker` must:

1. verify object version/checksum, declared MIME, magic bytes, size, dimensions/duration, and authorization context;
2. scan for malware and run deterministic OCR, QR/contact detection, metadata extraction, face/bystander and other policy-defined identifier detection;
3. strip metadata and render a new derivative whose pixels mask detected text, QR/contact data, faces/bystanders, and other required identifiers;
4. validate the derivative, calculate its hash, and write an attestation containing source/derivative IDs, hashes, scan/redaction policy versions, detected categories/counts, consent/purpose reference, and decision time;
5. keep original and derivative in separately authorized locations with explicit retention/state.

`fp-ai-gateway` accepts only an authorized derivative plus verifiable attestation and purpose/consent context. It rejects original/quarantine object references, missing/stale attestations, hash mismatches, disallowed purposes, and withdrawn/expired consent. Provider storage defaults to disabled. Raw images, prompts, and responses are not logged.

If reliable pixel redaction cannot be established, the media remains quarantined or enters deterministic/manual review. It is not sent to AI. AI output is advisory; medical diagnosis and unsafe recommendations are prohibited, and trainer review is required before workout use.

## Consequences

- Privacy controls add processing latency, storage, state transitions, evaluation, and manual-review paths.
- Redaction can reduce AI utility; safety/privacy takes precedence over feature completion.
- Source and derivative access, retention, legal hold, consent withdrawal, and deletion must be independently traceable.
- Mobile UI must explain purpose, optionality, processing state, failure, and withdrawal without dark patterns.

## Rejected alternatives

- **Send originals after EXIF removal:** rejected because identifying pixels remain.
- **Rely on the AI provider to find/redact PII:** rejected because disclosure occurs before the control.
- **One blanket onboarding consent:** rejected because consent must be purpose-specific and withdrawable.
- **Fail open when detection is uncertain:** rejected because uncertain redaction is not evidence of safe minimization.

## Test and compliance implications

- Build consented synthetic/expert-reviewed fixtures covering OCR, rotated/obfuscated contact, QR, faces/bystanders, metadata, false positives, and hard-to-redact cases across supported formats.
- Tests prove the gateway rejects originals and invalid/stale/mismatched attestations, and no fixture identifier reaches provider payloads or telemetry.
- Exercise duplicate/stale jobs, deletion during processing, consent withdrawal, legal hold, quarantine expiry, unauthorized signed URL, and manual review.
- Record redaction recall/precision thresholds, residual-risk sign-off, retention, processor/subprocessor terms, and user disclosure before production.

## Related documents

- [Privacy architecture](../architecture/privacy.md)
- [AI architecture](../architecture/ai-architecture.md)
- [Security architecture](../architecture/security.md)
- [ADR 0002](0002-isolate-openai-gateway.md)
- [ADR 0006](0006-use-sqs-for-cross-language-media-jobs.md)
