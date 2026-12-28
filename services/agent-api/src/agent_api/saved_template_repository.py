"""SQLite persistence adapter for saved A2UI template records."""

import json
import sqlite3
from contextlib import closing
from pathlib import Path

from agent_api.saved_template_models import (
    SavedTemplate,
    SavedTemplateNameConflictError,
)


def _default_database_path() -> Path:
    return Path(__file__).resolve().parents[2] / ".local" / "a2ui_templates.sqlite3"


class SQLiteSavedTemplateRepository:
    """Store template records in the sandbox's ignored local database."""

    def __init__(self, database_path: Path | None = None) -> None:
        self.database_path = database_path or _default_database_path()

    def _connect(self) -> sqlite3.Connection:
        self.database_path.parent.mkdir(parents=True, exist_ok=True)
        connection = sqlite3.connect(self.database_path)
        connection.row_factory = sqlite3.Row
        connection.execute(
            """CREATE TABLE IF NOT EXISTS saved_templates (
                template_id TEXT PRIMARY KEY,
                name TEXT NOT NULL COLLATE NOCASE UNIQUE,
                protocol_version TEXT NOT NULL,
                catalog_id TEXT NOT NULL,
                surface_id TEXT NOT NULL,
                express_source TEXT NOT NULL,
                required_data_paths TEXT NOT NULL,
                created_at TEXT NOT NULL
            )"""
        )
        return connection

    @staticmethod
    def _to_record(row: sqlite3.Row) -> SavedTemplate:
        return SavedTemplate(
            template_id=row["template_id"],
            name=row["name"],
            protocol_version=row["protocol_version"],
            catalog_id=row["catalog_id"],
            surface_id=row["surface_id"],
            express_source=row["express_source"],
            required_data_paths=json.loads(row["required_data_paths"]),
            created_at=row["created_at"],
        )

    def list_all(self) -> list[SavedTemplate]:
        if not self.database_path.exists():
            return []

        with closing(self._connect()) as connection, connection:
            rows = connection.execute(
                """SELECT template_id, name, protocol_version, catalog_id,
                          surface_id, express_source, required_data_paths, created_at
                   FROM saved_templates
                   ORDER BY created_at DESC, name COLLATE NOCASE"""
            ).fetchall()

        return [self._to_record(row) for row in rows]

    def get(self, template_id: str) -> SavedTemplate | None:
        if not self.database_path.exists():
            return None

        with closing(self._connect()) as connection, connection:
            row = connection.execute(
                """SELECT template_id, name, protocol_version, catalog_id,
                          surface_id, express_source, required_data_paths, created_at
                   FROM saved_templates
                   WHERE template_id = ?""",
                (template_id,),
            ).fetchone()

        return self._to_record(row) if row is not None else None

    def insert(self, template: SavedTemplate) -> None:
        try:
            with closing(self._connect()) as connection, connection:
                connection.execute(
                    """INSERT INTO saved_templates (
                           template_id, name, protocol_version, catalog_id,
                           surface_id, express_source, required_data_paths, created_at
                       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    (
                        template.template_id,
                        template.name,
                        template.protocol_version,
                        template.catalog_id,
                        template.surface_id,
                        template.express_source,
                        json.dumps(template.required_data_paths),
                        template.created_at,
                    ),
                )
        except sqlite3.IntegrityError as error:
            raise SavedTemplateNameConflictError(
                f"A saved template named {template.name!r} already exists."
            ) from error
