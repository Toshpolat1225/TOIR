"""Two foreign keys that only existed in application code (CODEX DATA-04).

gtk_wagon_mileage_log.loco_asset_id -> fixed_assets (CASCADE, like wagon_asset_id of the same table)
daily_readiness_snapshots.section_id -> sections (SET NULL)

Checked on live data before writing: 0 orphan rows in both tables. Added NOT VALID and validated, so the lock is short.

Revision ID: 0050_missing_foreign_keys
Revises: 0049_asset_service_life
"""
from alembic import op

revision = "0050_missing_foreign_keys"
down_revision = "0049_asset_service_life"
branch_labels = None
depends_on = None

LOG_FK = "gtk_wagon_mileage_log_loco_asset_id_fkey"
SNAP_FK = "daily_readiness_snapshots_section_id_fkey"


def upgrade() -> None:
    op.execute(
        f"ALTER TABLE gtk_wagon_mileage_log ADD CONSTRAINT {LOG_FK} "
        "FOREIGN KEY (loco_asset_id) REFERENCES fixed_assets(id) ON DELETE CASCADE NOT VALID"
    )
    op.execute(f"ALTER TABLE gtk_wagon_mileage_log VALIDATE CONSTRAINT {LOG_FK}")
    op.execute(
        f"ALTER TABLE daily_readiness_snapshots ADD CONSTRAINT {SNAP_FK} "
        "FOREIGN KEY (section_id) REFERENCES sections(id) ON DELETE SET NULL NOT VALID"
    )
    op.execute(f"ALTER TABLE daily_readiness_snapshots VALIDATE CONSTRAINT {SNAP_FK}")


def downgrade() -> None:
    op.execute(f"ALTER TABLE daily_readiness_snapshots DROP CONSTRAINT IF EXISTS {SNAP_FK}")
    op.execute(f"ALTER TABLE gtk_wagon_mileage_log DROP CONSTRAINT IF EXISTS {LOG_FK}")
