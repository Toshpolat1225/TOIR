"""Nomenclature code is unique across the single 1C directory.

Additive: one partial unique index (rows without a code are not constrained).

Revision ID: 0047_nomenclature_unique_code
Revises: 0046_stock_risk
"""
from alembic import op

revision = "0047_nomenclature_unique_code"
down_revision = "0046_stock_risk"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index(
        "uq_nomenclature_code", "nomenclature", ["code"], unique=True,
        postgresql_where="code IS NOT NULL AND btrim(code) <> ''",
    )


def downgrade() -> None:
    op.drop_index("uq_nomenclature_code", table_name="nomenclature")
