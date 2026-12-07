import asyncio
import random
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from typing import Any
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.timeutil import today_local
from app.models.identity import User
from app.models.maintenance import MaintenancePlan, interval_applies
from app.models.work_orders import WorkOrder
from app.repositories import work_orders as repository
from app.repositories import maintenance as maintenance_repository
from app.services import maintenance_lifecycle as maintenance_lifecycle
from app.repositories import references as references_repository
from app.schemas.work_orders import (
    NormCheckRequest,
    NormCheckResult,
    WorkOrderCreate,
    WorkOrderRead,
    WorkOrderUpdate,
)


def _not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Work order not found")


def _conflict(detail: str) -> HTTPException:
    return HTTPException(status_code=409, detail=detail)


def _is_work_order_number_conflict(exc: IntegrityError) -> bool:
    current: BaseException | None = exc.orig
    visited: set[int] = set()
    while current is not None and id(current) not in visited:
        visited.add(id(current))
        diagnostic = getattr(current, "diag", None)
        constraint_name = getattr(current, "constraint_name", None) or getattr(
            diagnostic, "constraint_name", None
        )
        sqlstate = getattr(current, "sqlstate", None) or getattr(
            current, "pgcode", None
        )
        if (
            constraint_name == "work_orders_number_key"
            and sqlstate in {None, "23505"}
        ):
            return True
        current = current.__cause__ or current.__context__
    return False


def _aware(value: datetime | None) -> datetime | None:
    if value is not None and value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


def _planned_hours(repairs: list[dict[str, Any]]) -> Decimal | None:
    durations = [repair.get("duration_hours") for repair in repairs]
    if not durations or any(value is None for value in durations):
        return None
    return sum(durations, Decimal("0"))


def _read(row: dict[str, Any]) -> WorkOrderRead:
    order = row["order"]
    now = datetime.now(timezone.utc)
    return WorkOrderRead(
        **{
            key: getattr(order, key)
            for key in (
                "id", "number", "fixed_asset_id", "section_id", "department_id",
                "order_kind", "status", "priority", "executor_id", "chief_id",
                "description", "note", "date_start", "date_end", "closed_at",
                "actual_start", "actual_end",
                "mileage_at_creation", "mileage_threshold", "created_by",
                "updated_by", "created_at", "updated_at",
            )
        },
        created_by_name=row.get("created_by_name"),
        updated_by_name=row.get("updated_by_name"),
        planned_hours=_planned_hours(row["repairs"]),
        asset_name=row["asset_name"],
        asset_inv_number=row["asset_inv_number"],
        executor_name=row["executor_name"],
        section_name=row["section_name"],
        is_overdue=bool(
            order.status in {"pending", "in_progress"}
            and order.date_end is not None
            and order.date_end < now
        ),
        repairs=row["repairs"],
    )


async def list_orders(
    db: AsyncSession,
    user: User,
    *,
    status_filter: str | None,
    open_only: bool,
    section_id: UUID | None,
    department_id: UUID | None,
    fixed_asset_id: UUID | None,
    executor_id: UUID | None,
    work_type_id: UUID | None,
    material_q: str | None,
    date_from: datetime | None,
    date_to: datetime | None,
    q: str | None,
    limit: int,
    offset: int,
    sort_by: str,
    sort_order: str,
) -> tuple[list[WorkOrderRead], int]:
    if user.role == "master" and user.section_id is None:
        raise _not_found()

    statuses: list[str] | None = None
    if open_only:
        statuses = ["pending", "in_progress"]
    elif status_filter:
        statuses = [value.strip() for value in status_filter.split(",") if value.strip()]
        allowed = {"pending", "in_progress", "completed", "cancelled"}
        if not statuses or any(value not in allowed for value in statuses):
            raise HTTPException(status_code=422, detail="Invalid status filter")
    try:
        rows, total = await repository.list_orders(
            db,
            statuses=statuses,
            section_id=section_id,
            department_id=department_id,
            fixed_asset_id=fixed_asset_id,
            executor_id=executor_id,
            work_type_id=work_type_id,
            material_q=material_q,
            date_from=date_from,
            date_to=date_to,
            q=q,
            master_section_id=user.section_id if user.role == "master" else None,
            limit=limit,
            offset=offset,
            sort_by=sort_by,
            sort_order=sort_order,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return [_read(row) for row in rows], total


async def get_order(db: AsyncSession, user: User, order_id: UUID) -> WorkOrderRead:
    if user.role == "master" and user.section_id is None:
        raise _not_found()
    row = await repository.get_order_row(
        db,
        order_id,
        master_section_id=user.section_id if user.role == "master" else None,
    )
    if row is None:
        raise _not_found()
    return _read(row)


async def _resolve_create_scope(
    db: AsyncSession, user: User, payload: WorkOrderCreate
) -> tuple[UUID, UUID | None, Decimal | None]:
    asset = await repository.get_asset(db, payload.fixed_asset_id, lock=True)
    if asset is None:
        raise HTTPException(status_code=422, detail="Fixed asset does not exist")
    target_section_id = payload.section_id or asset.section_id
    if target_section_id is None:
        raise HTTPException(status_code=422, detail="A section is required for this work order")
    if user.role == "master":
        if user.section_id is None or target_section_id != user.section_id:
            raise HTTPException(status_code=403, detail="Cannot create work orders for another section")
        if asset.section_id != user.section_id:
            raise HTTPException(status_code=403, detail="Fixed asset is outside your section")
    section = await repository.get_section(db, target_section_id)
    if section is None:
        raise HTTPException(status_code=422, detail="Section does not exist")
    if section.is_archived:
        raise HTTPException(
            status_code=422,
            detail="Cannot create a work order in an archived section",
        )
    department_id = payload.department_id or section.department_id
    if user.role == "master" and department_id != section.department_id:
        raise HTTPException(status_code=403, detail="Department is outside your section")
    return target_section_id, department_id, await repository.get_known_asset_mileage(db, asset)


async def create_order(
    db: AsyncSession, user: User, payload: WorkOrderCreate
) -> WorkOrderRead:
    master_section_id = user.section_id if user.role == "master" else None
    if user.role == "master" and master_section_id is None:
        raise HTTPException(status_code=403, detail="Master user must be assigned to a section")
    maintenance_plan_id = payload.maintenance_plan_id
    maintenance_interval_id = payload.maintenance_interval_id
    plan = None
    if maintenance_plan_id is not None:
        plan = await maintenance_repository.get_plan(
            db,
            maintenance_plan_id,
            master_section_id=master_section_id,
        )
        if plan is None and master_section_id is not None:
            raise _not_found()
        if plan is None or plan.asset_id != payload.fixed_asset_id:
            raise HTTPException(
                status_code=422,
                detail="Maintenance plan must exist and belong to the selected fixed asset",
            )
    section_id, department_id, mileage = await _resolve_create_scope(db, user, payload)
    user_id = user.id
    if maintenance_plan_id is not None:
        assert plan is not None
        if plan.work_order_id is not None:
            raise _conflict(
                "Maintenance plan is already linked to a work order"
            )
        if plan.status in {"completed", "cancelled"}:
            raise _conflict("A completed or cancelled maintenance plan cannot be reopened")
        if (
            maintenance_interval_id is not None
            and plan.interval_id != maintenance_interval_id
        ):
            raise HTTPException(
                status_code=422,
                detail="Maintenance plan does not match the selected maintenance interval",
            )
        maintenance_interval_id = plan.interval_id
        if (
            payload.maintenance_trigger_mileage is not None
            and plan.trigger_mileage != payload.maintenance_trigger_mileage
        ):
            raise HTTPException(
                status_code=422,
                detail="Maintenance plan does not match the selected mileage threshold",
            )
        interval = await maintenance_repository.get_interval(db, plan.interval_id)
        if interval is not None and interval.work_type_id is not None and all(
            repair.work_type_id != interval.work_type_id
            for repair in payload.repairs
        ):
            raise HTTPException(
                status_code=422,
                detail="Work order repair type does not match the maintenance plan",
            )
    elif maintenance_interval_id is not None:
        asset = await repository.get_asset(db, payload.fixed_asset_id)
        interval = await maintenance_repository.get_interval(
            db, maintenance_interval_id
        )
        if (
            asset is None
            or interval is None
            or not interval.is_active
            or not interval_applies(interval, asset)
        ):
            raise HTTPException(
                status_code=422,
                detail="Maintenance interval is not active for the selected fixed asset",
            )
        if interval.work_type_id is not None and all(
            repair.work_type_id != interval.work_type_id
            for repair in payload.repairs
        ):
            raise HTTPException(
                status_code=422,
                detail="Work order repair type does not match the maintenance interval",
            )
    base_time = datetime.now(timezone.utc).replace(microsecond=0)
    # automation: planned start = now; planned end = start + the sum of the chosen repair types' standard hours
    date_start = _aware(payload.date_start) or base_time
    date_end = _aware(payload.date_end)
    if date_end is None:
        hours = await repository.total_duration_hours(
            db, [repair.work_type_id for repair in payload.repairs]
        )
        if hours is not None:
            date_end = date_start + timedelta(hours=float(hours))
    if date_end is not None and date_end < date_start:
        raise HTTPException(status_code=422, detail="Planned end must not be earlier than planned start")
    for attempt in range(5):
        number = f"НЗ-{(base_time + timedelta(seconds=attempt)).strftime('%Y%m%d-%H%M%S')}"
        try:
            async with db.begin_nested():
                order = WorkOrder(
                    number=number,
                    fixed_asset_id=payload.fixed_asset_id,
                    section_id=section_id,
                    department_id=department_id,
                    order_kind=payload.order_kind,
                    status="pending",
                    priority=payload.priority,
                    executor_id=payload.executor_id,
                    chief_id=payload.chief_id,
                    description=payload.description,
                    note=payload.note,
                    date_start=date_start,
                    date_end=date_end,
                    mileage_at_creation=mileage,
                    created_by=user_id,
                    updated_by=user_id,
                )
                db.add(order)
                await db.flush()
                order_id = order.id
                await repository.add_repair_rows(db, order_id, payload.repairs)
                if maintenance_plan_id is not None or maintenance_interval_id is not None:
                    await maintenance_repository.lock_asset_mileage(
                        db, payload.fixed_asset_id
                    )
                    if maintenance_plan_id is not None:
                        plan = await maintenance_repository.get_plan(
                            db,
                            maintenance_plan_id,
                            master_section_id=master_section_id,
                            lock=True,
                        )
                    else:
                        plan = await maintenance_repository.get_plan_for_trigger(
                            db,
                            payload.fixed_asset_id,
                            maintenance_interval_id,
                            payload.maintenance_trigger_mileage,
                            master_section_id=master_section_id,
                        )
                        if plan is None:
                            plan = MaintenancePlan(
                                asset_id=payload.fixed_asset_id,
                                interval_id=maintenance_interval_id,
                                trigger_mileage=payload.maintenance_trigger_mileage,
                                scheduled_date=date_start.date(),
                                status="scheduled",
                            )
                            db.add(plan)
                            await db.flush()
                    if plan is None and master_section_id is not None:
                        raise _not_found()
                    if plan is None or plan.asset_id != payload.fixed_asset_id:
                        raise HTTPException(
                            status_code=422,
                            detail="Maintenance plan must exist and belong to the selected fixed asset",
                        )
                    if plan.status in {"completed", "cancelled", "covered", "waived"}:
                        raise _conflict(
                            "A completed, covered, waived or cancelled maintenance plan cannot be reopened"
                        )
                    # starting the work is the decision to act: a blocked plan is released by it
                    plan.blocked_reason = None
                    plan.blocked_until = None
                    plan.blocked_note = None
                    plan.blocked_by_disruption_id = None
                    plan.work_order_id = order_id
                    plan.status = "in_progress"
                    plan.updated_at = datetime.now(timezone.utc)
            await db.commit()
            result = await repository.get_order_row(db, order_id)
            if result is None:
                raise RuntimeError("Created work order could not be reloaded")
            return _read(result)
        except IntegrityError as exc:
            number_conflict = _is_work_order_number_conflict(exc)
            await db.rollback()
            if not number_conflict:
                raise _conflict(
                    "Work order references an invalid asset, section, employee, "
                    "work type, or nomenclature item"
                ) from exc
            if attempt == 4:
                raise _conflict(
                    "Could not generate a unique work order number after several attempts"
                ) from exc
            await asyncio.sleep(random.uniform(0.01, 0.05))
        except Exception:
            await db.rollback()
            raise
    raise _conflict("Could not generate a unique work order number")


async def update_order(
    db: AsyncSession, user: User, order_id: UUID, payload: WorkOrderUpdate
) -> WorkOrderRead:
    if user.role == "master" and user.section_id is None:
        raise _not_found()
    order = await repository.get_order(
        db,
        order_id,
        master_section_id=user.section_id if user.role == "master" else None,
        lock=True,
    )
    if order is None:
        raise _not_found()
    if "fixed_asset_id" in payload.model_fields_set and payload.fixed_asset_id != order.fixed_asset_id:
        raise _conflict("The fixed asset cannot be changed after the work order is opened")
    if order.status in {"completed", "cancelled"}:
        raise _conflict("Completed or cancelled work orders cannot be modified")
    values = payload.model_dump(exclude_unset=True, exclude={"repairs"})
    requested_status = values.get("status")
    if requested_status is not None and requested_status != order.status:
        allowed = {
            "pending": {"in_progress", "cancelled"},
            "in_progress": {"completed", "cancelled"},
        }
        if requested_status not in allowed.get(order.status, set()):
            raise _conflict(f"Invalid status transition: {order.status} -> {requested_status}")

    target_section = values.get("section_id", order.section_id)
    if user.role == "master" and target_section != user.section_id:
        raise HTTPException(status_code=403, detail="Cannot move work orders to another section")
    if "fixed_asset_id" in values:
        asset = await repository.get_asset(db, values["fixed_asset_id"])
        if asset is None:
            raise HTTPException(status_code=422, detail="Fixed asset does not exist")
        if "section_id" not in values and asset.section_id is not None:
            values["section_id"] = asset.section_id
            target_section = asset.section_id
        if user.role == "master" and asset.section_id != user.section_id:
            raise HTTPException(status_code=403, detail="Fixed asset is outside your section")
    if "section_id" in values:
        section = await repository.get_section(db, values["section_id"])
        if section is None:
            raise HTTPException(status_code=422, detail="Section does not exist")
        if (
            section.is_archived
            and (
                values["section_id"] != order.section_id
                or "fixed_asset_id" in values
            )
        ):
            raise HTTPException(
                status_code=422,
                detail="Cannot move a work order to an archived section",
            )
        if "department_id" not in values and section.department_id is not None:
            values["department_id"] = section.department_id
    elif "fixed_asset_id" in values and target_section is not None:
        if await references_repository.get_non_archived_section(db, target_section) is None:
            raise HTTPException(
                status_code=422,
                detail="Cannot move a work order to an archived section",
            )
    if user.role == "master":
        section = await repository.get_section(db, target_section)
        if section is None or (
            "department_id" in values
            and values["department_id"] is not None
            and values["department_id"] != section.department_id
        ):
            raise HTTPException(status_code=403, detail="Department is outside your section")
    now_ts = datetime.now(timezone.utc)
    if requested_status == "in_progress" and order.actual_start is None:
        values["actual_start"] = now_ts
    if requested_status == "completed":
        values["closed_at"] = now_ts
        values["actual_end"] = now_ts
        if order.actual_start is None:
            values["actual_start"] = now_ts
    values["updated_at"] = now_ts
    values["updated_by"] = getattr(user, "id", None)
    try:
        for field, value in values.items():
            setattr(order, field, value)
        if "repairs" in payload.model_fields_set:
            await repository.replace_repairs(db, order.id, payload.repairs or [])
        if requested_status == "completed":
            await maintenance_lifecycle.complete_plan_for_order(
                db, order, today_local(), user=user
            )
        elif requested_status == "cancelled":
            await maintenance_lifecycle.release_plan_for_order(
                db, order.id, note="наряд отменён"
            )
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise _conflict("Work order references an invalid record or violates a database constraint") from exc
    except Exception:
        await db.rollback()
        raise
    return await get_order(db, user, order_id)


async def delete_order(db: AsyncSession, order_id: UUID, user: User | None = None) -> None:
    if user is not None and user.role == "master" and user.section_id is None:
        raise _not_found()
    order = await repository.get_order(
        db,
        order_id,
        master_section_id=user.section_id if user is not None and user.role == "master" else None,
        lock=True,
    )
    if order is None:
        raise _not_found()
    await maintenance_lifecycle.release_plan_for_order(
        db, order.id, note="наряд удалён"
    )
    await db.delete(order)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise _conflict("Work order is referenced by records and cannot be deleted") from exc


async def check_norms(
    db: AsyncSession, user: User, payload: NormCheckRequest
) -> list[NormCheckResult]:
    if user.role == "master":
        section = await repository.get_section(db, user.section_id) if user.section_id else None
        if section is None or section.department_id != payload.department_id:
            raise _not_found()
    keys = [(item.nomenclature_id, item.work_type_id) for item in payload.items]
    norms = await repository.find_norms(db, payload.department_id, keys)
    results: list[NormCheckResult] = []
    for item in payload.items:
        norm = norms.get((item.nomenclature_id, item.work_type_id))
        if norm is None:
            results.append(
                NormCheckResult(
                    nomenclature_id=item.nomenclature_id,
                    work_type_id=item.work_type_id,
                    qty=item.qty,
                    standard_quantity=None,
                    deviation_percent=None,
                    warning=False,
                    estimated_cost=None,
                )
            )
            continue
        if norm.standard_quantity == 0:
            deviation = None
            warning = item.qty > 0
        else:
            deviation = (
                (item.qty - norm.standard_quantity) / norm.standard_quantity * Decimal("100")
            )
            warning = deviation > Decimal("20")
        results.append(
            NormCheckResult(
                nomenclature_id=item.nomenclature_id,
                work_type_id=item.work_type_id,
                qty=item.qty,
                standard_quantity=norm.standard_quantity,
                deviation_percent=deviation,
                warning=warning,
                estimated_cost=item.qty * norm.avg_price,
            )
        )
    return results


async def list_template_items(
    db: AsyncSession, user: User, work_type_id: UUID, department_id: UUID | None
) -> list[dict[str, Any]]:
    if user.role == "master" and department_id is not None:
        section = await repository.get_section(db, user.section_id) if user.section_id else None
        if section is None or section.department_id != department_id:
            raise _not_found()
    return await repository.list_template_items(db, work_type_id, department_id)
