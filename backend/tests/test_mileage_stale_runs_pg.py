"""A run left «running» by a killed process is closed by the next run that holds the advisory lock (CODEX INT-04)."""
import pytest
from sqlalchemy import delete, select

from app.core.database import SessionFactory
from app.models.mileage import MileageCalculationRun
from app.services import wagon_mileage_run as service


@pytest.mark.pg
@pytest.mark.asyncio
async def test_interrupted_running_rows_are_closed_and_finished_rows_are_not_touched():
    async with SessionFactory() as db:
        stale = MileageCalculationRun(algorithm_version="test", status="running", input_watermark={})
        done = MileageCalculationRun(algorithm_version="test", status="completed", input_watermark={})
        db.add_all([stale, done])
        await db.commit()
        stale_id, done_id = stale.id, done.id
        try:
            closed = await service._close_interrupted_runs(db)
            assert closed >= 1
            rows = {r.id: r for r in (await db.execute(select(MileageCalculationRun).where(MileageCalculationRun.id.in_([stale_id, done_id])))).scalars()}
            await db.refresh(rows[stale_id])
            assert rows[stale_id].status == "failed"
            assert rows[stale_id].error == "interrupted"
            assert rows[stale_id].completed_at is not None
            assert rows[done_id].status == "completed"
        finally:
            await db.execute(delete(MileageCalculationRun).where(MileageCalculationRun.id.in_([stale_id, done_id])))
            await db.commit()
