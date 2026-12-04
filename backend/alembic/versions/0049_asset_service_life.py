"""Asset service life and its extension decision (from the wagon card index).

Additive: one new table.

Revision ID: 0049_asset_service_life
Revises: 0048_interval_model_scope
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0049_asset_service_life"
down_revision = "0048_interval_model_scope"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "asset_service_life",
        sa.Column("asset_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("fixed_assets.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("service_life_end_year", sa.Integer()),
        sa.Column("extension_until", sa.Date()),
        sa.Column("extension_decision_no", sa.Text()),
        sa.Column("extended_by", sa.Text()),
        sa.Column("extension_note", sa.Text()),
        sa.Column("source", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.text("now()")),
    )
    op.execute(
        "CREATE TRIGGER trg_asset_service_life_updated BEFORE UPDATE ON asset_service_life "
        "FOR EACH ROW EXECUTE FUNCTION set_updated_at()"
    )


def downgrade() -> None:
    op.drop_table("asset_service_life")
