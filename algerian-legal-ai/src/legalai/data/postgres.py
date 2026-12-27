"""Read-only adapters for Arena's PostgreSQL document and passage source of truth."""
from __future__ import annotations

from typing import Any

from ..schemas import Chunk


def load_chunks(database_url: str, visitor_id: str | None = None) -> list[Chunk]:
    """Load ready legal passages visible to a visitor; no PostgreSQL writes are performed."""
    try:
        import psycopg
        from psycopg.rows import dict_row
    except ImportError as exc:  # pragma: no cover - environment dependent
        raise RuntimeError("PostgreSQL retrieval needs psycopg[binary].") from exc

    sql = """
        select p.id, p.document_id, p.lang, p.ordinal, p.article_number, p.label,
               p.content, p.page, p.status, p.stale_since, p.amended_by,
               d.slug, d.kind, d.title, d.cite, d.sources, d.as_of, d.is_synthetic,
               d.owner_id, p.article_key
        from passages p join documents d on d.id = p.document_id
        where d.status = 'ready' and p.status is distinct from 'repealed'
          and (d.owner_id is null or d.owner_id = %s)
        order by d.sort_order, p.ordinal, p.lang
    """
    with psycopg.connect(database_url, row_factory=dict_row, connect_timeout=5) as conn:
        rows = conn.execute(sql, (visitor_id,)).fetchall()
    chunks: list[Chunk] = []
    for row in rows:
        title = row["title"] if isinstance(row["title"], dict) else {}
        citation = row["cite"] if isinstance(row["cite"], dict) else {}
        chunks.append(Chunk(
            chunk_id=f"{row['document_id']}:{row['id']}", doc_id=str(row["document_id"]),
            text=row["content"], article_number=row["article_number"], heading=row["label"],
            chunk_index=row["ordinal"], is_synthetic=row["is_synthetic"],
            metadata={
                "passage_id": row["id"], "slug": row["slug"], "kind": row["kind"],
                "article_key": row["article_key"],
                "title": title, "cite": citation, "sources": row["sources"],
                "as_of": row["as_of"], "language": row["lang"], "page": row["page"],
                "status": row["status"], "stale_since": row["stale_since"],
                "amended_by": row["amended_by"], "owner_id": row["owner_id"],
            },
        ))
    return chunks
