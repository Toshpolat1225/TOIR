from collections.abc import Iterable
from datetime import datetime
from uuid import UUID
from decimal import Decimal

from sqlalchemy import exists, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.assets import FixedAsset
from app.models.mileage import WagonMileageOpeningBalance
from app.models.mileage import WagonMileageLedger


async def has_approved_projection(db: AsyncSession, asset_id: UUID) -> bool:
    """True when the wagon's mileage (`fixed_assets.mileage`) is a published projection.

    Decision D9: projection = approved opening balance + eligible CONFIRMED *and* ESTIMATED ledger km.
    Without an administrator-approved opening balance nothing is published, so only that decides it.
    (The old rule asked for at least one CONFIRMED ledger row, which wrongly dropped wagons whose km
    are estimated by Wialon brackets, i.e. almost every moving wagon.)
    """
    return bool(
        await db.scalar(
            select(
                exists().where(
                    WagonMileageOpeningBalance.asset_id == asset_id,
                    WagonMileageOpeningBalance.status == "approved",
                )
            )
        )
    )


async def approved_projection_asset_ids(db: AsyncSession, asset_ids: Iterable[UUID]) -> set[UUID]:
    """Batch form of `has_approved_projection`."""
    ids = list(asset_ids)
    if not ids:
        return set()
    rows = await db.scalars(
        select(WagonMileageOpeningBalance.asset_id).where(
            WagonMileageOpeningBalance.asset_id.in_(ids),
            WagonMileageOpeningBalance.status == "approved",
        )
    )
    return set(rows.all())


async def estimated_projection_asset_ids(db: AsyncSession, asset_ids: Iterable[UUID]) -> set[UUID]:
    """Wagons whose projection includes ESTIMATED km (shown as approximate, never as measured)."""
    ids = list(asset_ids)
    if not ids:
        return set()
    rows = await db.scalars(
        select(WagonMileageLedger.wagon_asset_id)
        .where(
            WagonMileageLedger.wagon_asset_id.in_(ids),
            WagonMileageLedger.status == "active",
            WagonMileageLedger.classification == "ESTIMATED",
            WagonMileageLedger.calculation_eligible.is_(True),
        )
        .distinct()
    )
    return set(rows.all())


async def get_asset_for_opening(
    db: AsyncSession,
    asset_id: UUID,
    *,
    section_id: UUID | None = None,
    lock: bool = False,
) -> FixedAsset | None:
    statement = select(FixedAsset).where(FixedAsset.id == asset_id)
    if section_id is not None:
        statement = statement.where(FixedAsset.section_id == section_id)
    if lock:
        statement = statement.with_for_update()
    return (await db.execute(statement)).scalar_one_or_none()


async def add_opening_balance(
    db: AsyncSession, opening: WagonMileageOpeningBalance
) -> WagonMileageOpeningBalance:
    db.add(opening)
    await db.flush()
    return opening


async def get_opening_for_update(
    db: AsyncSession, opening_id: UUID
) -> WagonMileageOpeningBalance | None:
    result = await db.execute(
        select(WagonMileageOpeningBalance)
        .where(WagonMileageOpeningBalance.id == opening_id)
        .with_for_update()
    )
    return result.scalar_one_or_none()


async def get_approved_opening_for_update(
    db: AsyncSession, asset_id: UUID
) -> WagonMileageOpeningBalance | None:
    result = await db.execute(
        select(WagonMileageOpeningBalance)
        .where(
            WagonMileageOpeningBalance.asset_id == asset_id,
            WagonMileageOpeningBalance.status == "approved",
        )
        .with_for_update()
    )
    return result.scalar_one_or_none()


async def get_approved_opening(
    db: AsyncSession, asset_id: UUID
) -> WagonMileageOpeningBalance | None:
    return await db.scalar(
        select(WagonMileageOpeningBalance).where(
            WagonMileageOpeningBalance.asset_id == asset_id,
            WagonMileageOpeningBalance.status == "approved",
        )
    )


async def list_opening_balances(
    db: AsyncSession,
    *,
    asset_id: UUID | None = None,
    section_id: UUID | None = None,
    status: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> tuple[list[WagonMileageOpeningBalance], int]:
    statement = select(WagonMileageOpeningBalance).join(
        FixedAsset, FixedAsset.id == WagonMileageOpeningBalance.asset_id
    )
    count_statement = (
        select(func.count())
        .select_from(WagonMileageOpeningBalance)
        .join(FixedAsset, FixedAsset.id == WagonMileageOpeningBalance.asset_id)
    )
    if asset_id is not None:
        statement = statement.where(WagonMileageOpeningBalance.asset_id == asset_id)
        count_statement = count_statement.where(
            WagonMileageOpeningBalance.asset_id == asset_id
        )
    if section_id is not None:
        statement = statement.where(FixedAsset.section_id == section_id)
        count_statement = count_statement.where(FixedAsset.section_id == section_id)
    if status is not None:
        statement = statement.where(WagonMileageOpeningBalance.status == status)
        count_statement = count_statement.where(
            WagonMileageOpeningBalance.status == status
        )

    total = await db.scalar(count_statement)
    result = await db.execute(
        statement.order_by(
            WagonMileageOpeningBalance.created_at.desc(),
            WagonMileageOpeningBalance.id.desc(),
        )
        .limit(limit)
        .offset(offset)
    )
    return list(result.scalars().all()), int(total or 0)


async def list_ledger_entries(
    db: AsyncSession,
    asset_id: UUID,
    *,
    active_only: bool = False,
    limit: int = 100,
    offset: int = 0,
) -> tuple[list[WagonMileageLedger], int]:
    filters = [WagonMileageLedger.wagon_asset_id == asset_id]
    if active_only:
        filters.append(WagonMileageLedger.status == "active")
    total = await db.scalar(
        select(func.count()).select_from(WagonMileageLedger).where(*filters)
    )
    result = await db.execute(
        select(WagonMileageLedger)
        .where(*filters)
        .order_by(
            WagonMileageLedger.period_from.desc(),
            WagonMileageLedger.created_at.desc(),
            WagonMileageLedger.id.desc(),
        )
        .limit(limit)
        .offset(offset)
    )
    return list(result.scalars().all()), int(total or 0)


async def summarize_active_ledger(
    db: AsyncSession,
    asset_id: UUID,
    *,
    effective_at: datetime | None = None,
) -> tuple[dict[str, Decimal], dict[str, int]]:
    filters = [
        WagonMileageLedger.wagon_asset_id == asset_id,
        WagonMileageLedger.status == "active",
    ]
    if effective_at is not None:
        filters.append(WagonMileageLedger.period_from >= effective_at)
    result = await db.execute(
        select(
            WagonMileageLedger.classification,
            func.coalesce(func.sum(WagonMileageLedger.distance_km), 0),
        )
        .where(*filters)
        .group_by(WagonMileageLedger.classification)
    )
    totals = {
        classification: Decimal(str(km))
        for classification, km in result.all()
    }
    # One labeled expression: two separate ["reason"] expressions bind different
    # parameters and PostgreSQL rejects the GROUP BY.
    reason_column = WagonMileageLedger.calculation_details["reason"].astext.label("reason")
    reasons_result = await db.execute(
        select(reason_column, func.count())
        .where(
            WagonMileageLedger.wagon_asset_id == asset_id,
            WagonMileageLedger.status == "active",
            WagonMileageLedger.classification == "HELD",
        )
        .group_by(reason_column)
    )
    reasons = {
        str(reason or "unknown"): int(count)
        for reason, count in reasons_result.all()
    }
    return totals, reasons
