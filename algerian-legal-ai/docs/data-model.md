# Data Model — Initial Logical Schema

This is the initial logical model. The backend owner must translate it into SQLAlchemy models and reviewed migrations. PostgreSQL is canonical.

## Tables

- `users`: `id`, `email` (unique), `password_hash`, `display_name`, `role`, `created_at`, `updated_at`, `disabled_at`.
- `refresh_sessions`: `id`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `created_at`.
- `chat_sessions`: `id`, `user_id`, `title`, `preferred_language`, `created_at`, `updated_at`, `deleted_at`.
- `chat_messages`: `id`, `session_id`, `role`, `content`, `status`, `detected_language`, `intent`, `model_metadata`, `created_at`.
- `message_citations`: `id`, `message_id`, `document_id`, `document_version`, `chunk_id`, `excerpt`.
- `feedback`: `id`, `message_id`, `user_id`, `rating`, `category`, `comment`, `created_at`.
- `documents`: `id`, `title`, `authority`, `document_type`, `document_identifier`, `document_date`, `language`, `source_url`, `file_sha256`, `storage_key`, `status`, `active_version`, `created_at`, `updated_at`.
- `document_versions`: `id`, `document_id`, `version_number`, `file_sha256`, `storage_key`, `extraction_status`, `index_status`, `created_at`.
- `document_chunks`: `id`, `document_id`, `document_version_id`, `ordinal`, `text`, `language`, `article`, `section_title`, `page_start`, `page_end`, `content_sha256`, `created_at`.
- `ingestion_jobs`: `id`, `document_id`, `document_version_id`, `status`, `progress`, `error_code`, `created_by`, `created_at`, `updated_at`.
- `audit_events`: `id`, `actor_user_id`, `action`, `resource_type`, `resource_id`, `metadata_redacted`, `created_at`.

## Invariants

1. Every chat session belongs to exactly one user.
2. A user can only access their own sessions/messages.
3. Only admins can upload, approve, reject or re-index official documents.
4. Only approved documents with a successfully indexed active version can enter legal retrieval.
5. A citation must reference a chunk from the exact document version used to generate the answer.
6. Qdrant points are derived from `document_chunks`; they can be rebuilt.
7. Store password hashes, never passwords or raw refresh tokens.
8. Use soft deletion or anonymization only where the retention policy requires it; define behavior explicitly.
