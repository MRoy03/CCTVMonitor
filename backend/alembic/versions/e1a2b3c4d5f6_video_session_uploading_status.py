"""video session uploading status

Revision ID: e1a2b3c4d5f6
Revises: d7d14475ff27
Create Date: 2026-12-04

"""

from collections.abc import Sequence

from alembic import op

revision: str = "e1a2b3c4d5f6"
down_revision: str | None = "d7d14475ff27"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        "ALTER TYPE videosessionstatus ADD VALUE IF NOT EXISTS 'UPLOADING' BEFORE 'QUEUED'"
    )


def downgrade() -> None:
    # Postgres has no DROP VALUE for enums; left as a no-op like other
    # enum-value additions in this project.
    pass
