"""Load the Monteria history straight into the database as source ``prueba`` (idempotent).

python -m gemelo.tools.importer --file "<path to Data_Model_IoTMLCQ_2024.xlsx>"
"""

from __future__ import annotations

import argparse
import os
import sys
from collections.abc import Iterable
from datetime import UTC, datetime
from pathlib import Path

from gemelo.ingest.service import process_message
from gemelo.ports.repository import Repository
from gemelo.tools.dataset import TOPIC, DatasetRow, read_rows, row_to_message

SOURCE = "prueba"


def import_rows(repo: Repository, rows: Iterable[DatasetRow]) -> tuple[int, int]:
    """Import rows through the normal ingest path. Returns (imported, skipped)."""
    existing = repo.existing_payloads(SOURCE, TOPIC)
    received_at = datetime.now(UTC)
    imported = skipped = 0
    for row in rows:
        topic, payload = row_to_message(row)
        if payload in existing:
            skipped += 1
            continue
        process_message(repo, topic, payload, SOURCE, received_at)
        existing.add(payload)
        imported += 1
    return imported, skipped


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="gemelo.tools.importer",
        description="Import the Monteria 2024 test dataset as source 'prueba' (idempotent).",
    )
    parser.add_argument("--file", default=os.environ.get("DATASET_PATH"), help="path to the xlsx")
    parser.add_argument("--database-url", default=os.environ.get("DATABASE_URL"))
    args = parser.parse_args(argv)
    if not args.file or not Path(args.file).is_file():
        parser.error("--file (or DATASET_PATH) must point to the dataset xlsx")
    if not args.database_url:
        parser.error("--database-url (or DATABASE_URL) is required")

    from gemelo.adapters.postgres import PostgresRepository, open_pool
    from gemelo.migrate import migrate

    migrate(args.database_url)
    pool = open_pool(args.database_url)
    try:
        imported, skipped = import_rows(PostgresRepository(pool), read_rows(args.file))
    finally:
        pool.close()
    print(f"Imported {imported} rows, skipped {skipped} already present.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
