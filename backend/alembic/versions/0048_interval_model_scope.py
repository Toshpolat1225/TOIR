"""Maintenance intervals can be scoped to asset models.

Additive: one nullable column. NULL keeps the old meaning (every model of the interval's asset types).

Revision ID: 0048_interval_model_scope
Revises: 0047_nomenclature_unique_code
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0048_interval_model_scope"
down_revision = "0047_nomenclature_unique_code"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("maintenance_intervals", sa.Column("asset_model_ids", postgresql.ARRAY(postgresql.UUID(as_uuid=True)), nullable=True))


def downgrade() -> None:
    op.drop_column("maintenance_intervals", "asset_model_ids")
