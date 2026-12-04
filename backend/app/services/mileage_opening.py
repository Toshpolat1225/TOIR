import logging
from datetime import datetime, timezone
from decimal import Decimal
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.identity import User
from app.models.mileage import WagonMileageOpeningBalance
from app.repositories import mileage as repository
from app.schemas.mileage import (
    MileageLedgerRead,
    MileageOpeningCreate,
    WagonMileageSummary,
)
from app.services.audit_log import set_audit_actor

logger = logging.getLogger(__name__)


def _not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Opening balance not found")


async def submit_opening_balance(
    db: AsyncSession,
    payload: MileageOpeningCreate,
    *,
    user: User,
    master_section_id: UUID | None = None,
) -> WagonMileageOpeningBalance:
    asset = await repository.get_asset_for_opening(
        db, payload.asset_id, section_id=master_section_id, lock=True
    )
    if asset is None:
        raise _not_found()
    if asset.asset_type != "wagon":
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Opening balance is only available for wagons",
        )

    set_audit_actor(
        db,
        actor_id=user.id,
        actor_name=user.full_name,
        actor_type="user",
        route="/api/v1/wagon-mileage/openings",
    )
    opening = WagonMileageOpeningBalance(
        asset_id=asset.id,
        mileage_km=payload.mileage_km,
        effective_at=payload.effective_at.astimezone(timezone.utc),
        created_by=user.id,
        note=payload.note,
        status="pending",
    )
    try:
        await repository.add_opening_balance(db, opening)
        await db.commit()
        await db.refresh(opening)
    except IntegrityError as exc:
        await db.rollback()
        logger.exception("Could not save wagon mileage opening balance")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Opening balance could not be saved",
        ) from exc
    return opening


async def approve_opening_balance(
    db: AsyncSession,
    opening_id: UUID,
    *,
    user: User,
    effective_at: datetime | None = None,
) -> WagonMileageOpeningBalance:
    opening = await repository.get_opening_for_update(db, opening_id)
    if opening is None:
        raise _not_found()
    if opening.status != "pending":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Opening balance is not pending",
        )
    self_approved = opening.created_by == user.id
    if self_approved and not settings.opening_balance_allow_self_approval:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Submitter and approver policy is pending approval",
        )
    if self_approved:
        # Policy allows it; keep a visible trail in the record itself.
        marker = "[self-approved by policy]"
        if marker not in (opening.note or ""):
            opening.note = f"{opening.note or ''} {marker}".strip()
        logger.warning(
            "Opening balance %s approved by its own submitter (policy flag on)",
            opening.id,
        )

    asset = await repository.get_asset_for_opening(db, opening.asset_id, lock=True)
    if asset is None:
        raise _not_found()
    if asset.asset_type != "wagon":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Opening balance asset is no longer a wagon",
        )

    previous = await repository.get_approved_opening_for_update(db, asset.id)
    if previous is not None:
        previous.status = "superseded"
        opening.supersedes_id = previous.id
        # The unique index allows ONE approved balance per wagon and is checked statement by statement:
        # the old one must leave "approved" before the new one enters it, whatever the flush order would be.
        await db.flush()

    set_audit_actor(
        db,
        actor_id=user.id,
        actor_name=user.full_name,
        actor_type="user",
        route="/api/v1/wagon-mileage/openings/approve",
    )
    if effective_at is not None:
        opening.effective_at = effective_at.astimezone(timezone.utc)
    opening.status = "approved"
    opening.approved_by = user.id
    opening.approved_at = datetime.now(timezone.utc)
    try:
        await db.commit()
        await db.refresh(opening)
    except IntegrityError as exc:
        await db.rollback()
        logger.exception("Could not approve wagon mileage opening balance")
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The opening balance could not be approved (another approval for this wagon ran at the same time)",
        ) from exc
    return opening


async def list_opening_balances(
    db: AsyncSession,
    *,
    asset_id: UUID | None = None,
    master_section_id: UUID | None = None,
    opening_status: str | None = None,
    limit: int = 100,
    offset: int = 0,
) -> tuple[list[WagonMileageOpeningBalance], int]:
    if asset_id is not None:
        asset = await repository.get_asset_for_opening(
            db, asset_id, section_id=master_section_id
        )
        if asset is None:
            raise _not_found()
    return await repository.list_opening_balances(
        db,
        asset_id=asset_id,
        section_id=master_section_id,
        status=opening_status,
        limit=limit,
        offset=offset,
    )


async def get_wagon_mileage_summary(
    db: AsyncSession,
    asset_id: UUID,
    *,
    master_section_id: UUID | None = None,
    limit: int = 100,
    offset: int = 0,
) -> WagonMileageSummary:
    asset = await repository.get_asset_for_opening(
        db, asset_id, section_id=master_section_id
    )
    if asset is None or asset.asset_type != "wagon":
        raise _not_found()

    opening = await repository.get_approved_opening(db, asset_id)
    totals, held_reasons = await repository.summarize_active_ledger(
        db,
        asset_id,
        effective_at=opening.effective_at if opening is not None else None,
    )
    entries, total = await repository.list_ledger_entries(
        db, asset_id, limit=limit, offset=offset
    )
    zero = Decimal("0")
    confirmed = totals.get("CONFIRMED", zero)
    estimated = totals.get("ESTIMATED", zero)
    held = totals.get("HELD", zero)
    return WagonMileageSummary(
        asset_id=asset_id,
        opening_balance_km=opening.mileage_km if opening is not None else None,
        projected_km=(
            opening.mileage_km + confirmed + estimated
            if opening is not None
            else None
        ),
        confirmed_km=confirmed,
        estimated_km=estimated,
        held_km=held,
        held_reasons=held_reasons,
        items=[MileageLedgerRead.model_validate(row) for row in entries],
        total=total,
        limit=limit,
        offset=offset,
    )
