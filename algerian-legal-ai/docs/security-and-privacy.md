# Security and Privacy Baseline

This is an engineering baseline, not a legal compliance certification.

- Authentication: reviewed password hashing, short-lived access tokens, revocable refresh sessions.
- Authorization: role-based admin access and ownership checks at service/repository boundaries.
- Uploads: strict size/type limits, content-signature validation, generated storage names, quarantine and malware scanning where available.
- Secrets: environment variables locally; managed secret storage in deployment; never commit credentials.
- Transport/storage: TLS in deployment and encryption at rest where supported.
- Data minimization: do not send unnecessary personal data to external model providers.
- Logging: no raw tokens, passwords, full documents, private audio or sensitive chat content by default.
- Retention: define deletion/export/retention policy for accounts, sessions, messages, uploaded files and audio before production.
- Audit: record privileged document approval/rejection/re-index actions.
- AI safety: only approved indexed evidence; validate citations; abstain when evidence is weak; label limitations and avoid presenting output as a substitute for qualified legal counsel.
- Provider boundary: Gemini is replaceable and is not the legal source of truth. Review provider data handling, region, retention and contractual terms before sending any user data.
- Regulatory review: assess applicable Algerian data-protection requirements, including Law 18-07, with qualified legal counsel before production.
