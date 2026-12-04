"""Creates the nomenclature (ТМЦ catalogue) of one department from a 1C «Ведомость по партиям» export.

Why: the stock import matches 1C lines to the catalogue; a fresh copy of the system has an empty catalogue, so every line would be «not found».
Only names are created. Items that already exist in the department (same name, case-insensitive) are left untouched.
Dry run by default: nothing is written unless `apply=True`.
"""
from __future__ import annotations

import re
from typing import Any

from app.core.timeutil import today_local

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.services.stock_import import _norm, is_party_ledger, parse_party_ledger, read_file


def plan_items(records: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """One catalogue item per name (1C may list the same item in several warehouses or batches)."""
    seen: dict[str, dict[str, Any]] = {}
    for r in records:
        clean = re.sub(r",\s*\d[\d ]{3,}$", "", r["name"]).strip()  # the article stays in «code», not in the name
        key = _norm(clean)
        if key not in seen:
            seen[key] = {"name": clean, "code": r.get("code") or None, "unit": (r.get("unit") or "шт.").strip() or "шт."}
    return list(seen.values())


async def import_nomenclature(db: AsyncSession, content: bytes, filename: str, *, department: str, apply: bool) -> dict[str, Any]:
    dep = (await db.execute(text("SELECT id, name FROM departments WHERE lower(name) = lower(:n)"), {"n": department})).mappings().first()
    if dep is None:
        raise ValueError(f"Department not found: {department}")
    existing = {
        _norm(r["name"]): r["name"]
        for r in (await db.execute(text("SELECT name FROM nomenclature WHERE department_id = :d"), {"d": dep["id"]})).mappings().all()
    }
    to_create: list[dict[str, Any]] = []
    already: list[str] = []
    for sheet_name, rows in read_file(content, filename):
        if not is_party_ledger(rows):
            continue
        records, _invalid, _skipped = parse_party_ledger(rows, as_of=today_local())
        for item in plan_items(records):
            if _norm(item["name"]) in existing:
                already.append(item["name"])
            else:
                to_create.append(item)
    if apply:
        for item in to_create:
            await db.execute(
                text("INSERT INTO nomenclature (department_id, name, code, unit, extra) VALUES (:d, :n, :c, :u, CAST(:x AS jsonb)) ON CONFLICT (department_id, name) DO NOTHING"),
                {"d": dep["id"], "n": item["name"], "c": item["code"], "u": item["unit"], "x": '{"source": "1c_vedomost"}'},
            )
        await db.commit()
    else:
        await db.rollback()
    return {
        "department": dep["name"],
        "applied": apply,
        "to_create": len(to_create),
        "already_exists": len(already),
        "sample_to_create": to_create[:15],
    }
