#!/usr/bin/env python3
"""TOIR scales reader (server side; replaces the Windows collector).

Reads each scale PC's Access database (Bridge_Scale.mdb, JET4) READ-ONLY from an SMB1 share that is mounted under
<mount_root>/<post>/ (default /scales/93, /scales/97), with the mdbtools CLI, and pushes new / changed rows to the backend
(POST /api/v1/scales/ingest). The payload is the same as the Windows collector's, so the backend is unchanged.

Why a full read per pass instead of id windows: mdbtools reads whole tables (about 5 s for both tables at the biggest post),
and a per-row digest compared with the state file then picks up operator edits automatically. The backend upsert is
idempotent (key: post + scale row id, row_hash), so a lost state file only means a re-send.

Stdlib only. Never writes to the shares. Never logs the token or any credentials.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import logging
import os
import struct
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path

MDB_NAME = "Bridge_Scale.mdb"
STAMP_FMT = "%Y-%m-%d %H:%M:%S"
DATE_FMT = "%Y-%m-%d"
TRAIN_CHUNK = 500        # backend limit: 1000 trains / 5000 weighings / 4 MB per request
WEIGHING_CHUNK = 3000
HEALTH_MAX_AGE_S = 900

TRAIN_COLS = ["Код состава", "Регистрация", "Номер состава", "Количество вагонов", "Вес", "Вес по документам", "Начало взвешивания",
              "Конец взвешивания", "Код груза", "Экскаватор", "Код оператора"]
WEIGHING_COLS = ["Код вагона", "Код состава", "Номер по порядку", "Вагон", "Брутто", "Тара", "Нетто", "Грузоподъемность", "Перегруз",
                 "Скорость", "Осей", "Дата взвешивания"]

log = logging.getLogger("scales-reader")


class ReaderError(RuntimeError):
    pass


@dataclass
class Config:
    posts: list[str]
    mount_root: Path
    url: str
    token: str
    interval: int
    full_read_seconds: int
    since: date
    state_dir: Path
    mdb_timeout: int

    @classmethod
    def from_env(cls) -> "Config":
        raw = os.environ.get("SCALES_POSTS", "93,97")
        posts = [p.split("=")[0].strip() for p in raw.split(",") if p.strip()]
        return cls(
            posts=posts,
            mount_root=Path(os.environ.get("SCALES_MOUNT_ROOT", "/scales")),
            url=os.environ.get("SCALES_INGEST_URL", "http://backend:8000").rstrip("/"),
            token=os.environ.get("SCALES_INGEST_TOKEN", ""),
            interval=int(os.environ.get("SCALES_READ_INTERVAL", "60")),
            full_read_seconds=int(os.environ.get("SCALES_FULL_READ_SECONDS", "300")),
            since=date.fromisoformat(os.environ.get("SCALES_SINCE", "2025-01-01")),
            state_dir=Path(os.environ.get("SCALES_STATE_DIR", "/state")),
            mdb_timeout=int(os.environ.get("SCALES_MDB_TIMEOUT", "240")),
        )


# ---------- reading ----------

def export_table(path: Path, table: str, timeout: int) -> list[dict]:
    """Rows of one Access table as dicts (all values are strings). Raises ReaderError on any mdbtools failure."""
    try:
        proc = subprocess.run(["mdb-export", "-T", STAMP_FMT, "-D", DATE_FMT, str(path), table], capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        raise ReaderError(f"mdb-export {table}: timeout after {timeout}s") from None
    if proc.returncode != 0:
        raise ReaderError(f"mdb-export {table}: rc={proc.returncode} {proc.stderr.decode('utf-8', 'replace')[:200]}")
    return list(csv.DictReader(io.StringIO(proc.stdout.decode("utf-8", "replace"), newline="")))


def require_columns(rows: list[dict], cols: list[str], table: str) -> None:
    if rows:
        missing = [c for c in cols if c not in rows[0]]
        if missing:
            raise ReaderError(f"table {table}: columns missing {missing} (the scale program's schema changed?)")


def _num(value, integer: bool = False, single: bool = False):
    """single=True: an Access "Single" column. mdbtools prints the shortest decimal of the 32-bit float (2.835); the old ODBC path
    gave the exact double of that float (2.8350000381...). Casting back through float32 restores it, so rounding (2.84) matches."""
    text = (value or "").strip()
    if not text:
        return None
    try:
        number = float(text)
    except ValueError:
        return None
    if integer:
        return int(number)
    if single:
        number = struct.unpack("f", struct.pack("f", number))[0]
    return number  # no rounding here: the backend rounds to 2 decimals itself, and rounding twice would move .xx5 ties


def _stamp(value):
    text = (value or "").strip()
    for fmt in (STAMP_FMT, DATE_FMT):
        try:
            return datetime.strptime(text, fmt).isoformat()
        except ValueError:
            continue
    return None


def _clean(value, limit: int = 40):
    text = (value or "").strip()[:limit]
    return text or None


def parse_trains(rows: list[dict], since: date) -> list[dict]:
    out = []
    cutoff = datetime.combine(since, datetime.min.time()).isoformat()
    for r in rows:
        started = _stamp(r["Начало взвешивания"])
        src_id = _num(r["Код состава"], integer=True)
        if src_id is None or started is None or started < cutoff:
            continue
        registered = _stamp(r["Регистрация"])
        out.append({
            "src_id": src_id, "registered_on": registered[:10] if registered else None, "loco_number": _clean(r["Номер состава"]),
            "declared_wagons": _num(r["Количество вагонов"], integer=True), "reported_weight_t": _num(r["Вес"]),
            "doc_weight_t": _num(r["Вес по документам"]), "started_at": started, "finished_at": _stamp(r["Конец взвешивания"]),
            "cargo_code": _num(r["Код груза"], integer=True), "excavator": _num(r["Экскаватор"], integer=True),
            "operator_code": _num(r["Код оператора"], integer=True),
        })
    return out


def parse_weighings(rows: list[dict], since: date) -> list[dict]:
    out = []
    cutoff = datetime.combine(since, datetime.min.time()).isoformat()
    for r in rows:
        weighed = _stamp(r["Дата взвешивания"])
        src_id, train_id = _num(r["Код вагона"], integer=True), _num(r["Код состава"], integer=True)
        if src_id is None or train_id is None or weighed is None or weighed < cutoff:
            continue
        out.append({
            "src_id": src_id, "train_src_id": train_id, "position": _num(r["Номер по порядку"], integer=True),
            "unit_label": _clean(r["Вагон"]), "gross_t": _num(r["Брутто"], single=True), "tare_t": _num(r["Тара"], single=True),
            "net_t": _num(r["Нетто"], single=True), "capacity_t": _num(r["Грузоподъемность"], single=True),
            "overload_t": _num(r["Перегруз"], single=True), "speed_kmh": _num(r["Скорость"], single=True),
            "axles": _num(r["Осей"], integer=True), "weighed_at": weighed,
        })
    return out


def read_dictionaries(path: Path, timeout: int) -> dict:
    out: dict = {}
    try:
        cargo = export_table(path, "Грузы", timeout)
        out["cargo"] = [{"code": c, "name": _clean(r.get("Наименование"), 100) or str(c)}
                        for r in cargo if (c := _num(r.get("Код груза"), integer=True)) is not None][:200]
        company = export_table(path, "Реквизиты предприятия", timeout)
        if company:
            out["tare_default_t"] = _num(company[0].get("Тара по умолчанию"))
            out["capacity_norm_t"] = _num(company[0].get("Норма"))
    except ReaderError as exc:  # dictionaries are optional: never block the weighings
        log.warning("dictionaries skipped: %s", str(exc)[:160])
    return out


# ---------- state / diff ----------

def digest(row: dict) -> str:
    return hashlib.md5(json.dumps(row, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()[:12]


def changed_rows(rows: list[dict], known: dict) -> list[dict]:
    return [r for r in rows if known.get(str(r["src_id"])) != digest(r)]


def load_state(path: Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_state(path: Path, state: dict) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(state, separators=(",", ":")), encoding="utf-8")
    tmp.replace(path)


# ---------- backend ----------

def push(cfg: Config, payload: dict) -> dict:
    request = urllib.request.Request(
        f"{cfg.url}/api/v1/scales/ingest", data=json.dumps(payload, ensure_ascii=False).encode("utf-8"), method="POST",
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {cfg.token}"},
    )
    try:
        with urllib.request.urlopen(request, timeout=120) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise ReaderError(f"backend answered {exc.code}: {exc.read().decode('utf-8', 'replace')[:200]}") from None


def chunks(items: list, size: int) -> list[list]:
    return [items[i:i + size] for i in range(0, len(items), size)]


def send_changes(cfg: Config, code: str, extras: dict, trains: list[dict], weighings: list[dict], mine: dict, push_fn=None) -> dict:
    """Trains first. The state advances only after the backend accepted a chunk.

    The backend DROPS a weighing whose train it does not know (counted as "orphaned", not stored). So a weighing is sent, and
    remembered as sent, only when its train was already accepted (is in the state); otherwise it is held back and retried every pass
    (the scale program can write a weighing before its `Составы` row appears). If the backend still reports orphans for a chunk,
    that chunk is not remembered either, so nothing is ever lost silently."""
    push_fn = push_fn or push
    totals = {"trains_changed": 0, "weighings_changed": 0, "weighings_orphaned": 0, "rematched": 0, "held": 0}
    pushed = 0

    def send(kind: str, part: list[dict]) -> dict:
        nonlocal pushed
        body = {"post": code, "mode": "live", **(extras if pushed == 0 else {}),
                "trains": part if kind == "t" else [], "weighings": part if kind == "w" else []}
        result = push_fn(cfg, body)
        pushed += 1
        for key in ("trains_changed", "weighings_changed", "weighings_orphaned", "rematched"):
            totals[key] += result.get(key, 0)
        return result

    for part in chunks(trains, TRAIN_CHUNK):
        send("t", part)
        for row in part:
            mine["t"][str(row["src_id"])] = digest(row)
    ready = [w for w in weighings if str(w["train_src_id"]) in mine["t"]]
    totals["held"] = len(weighings) - len(ready)
    for part in chunks(ready, WEIGHING_CHUNK):
        result = send("w", part)
        if result.get("weighings_orphaned", 0) == 0:
            for row in part:
                mine["w"][str(row["src_id"])] = digest(row)
    if pushed == 0:
        send("t", [])  # heartbeat: an empty push still refreshes last_pull_at, so the UI knows the reader is alive
    return totals


def read_post(cfg: Config, code: str) -> tuple[list[dict], list[dict], dict]:
    path = cfg.mount_root / code / MDB_NAME
    t_rows = export_table(path, "Составы", cfg.mdb_timeout)
    w_rows = export_table(path, "Вагоны", cfg.mdb_timeout)
    require_columns(t_rows, TRAIN_COLS, "Составы")
    require_columns(w_rows, WEIGHING_COLS, "Вагоны")
    return parse_trains(t_rows, cfg.since), parse_weighings(w_rows, cfg.since), read_dictionaries(path, cfg.mdb_timeout)


def run_post(cfg: Config, code: str, state: dict, dry_run: bool = False, push_fn=None, now: float | None = None) -> str:
    push_fn = push_fn or push
    path = cfg.mount_root / code / MDB_NAME
    stat = path.stat()
    signature = [int(stat.st_mtime), stat.st_size]  # taken BEFORE reading: a write during the read forces a re-read next pass
    mine = state.setdefault(code, {})
    mine.setdefault("t", {})
    mine.setdefault("w", {})
    now = time.time() if now is None else now
    if not dry_run and mine.get("sig") == signature and now - mine.get("full_at", 0) < cfg.full_read_seconds:
        push_fn(cfg, {"post": code, "mode": "live", "trains": [], "weighings": []})
        return "unchanged file, heartbeat only"
    trains, weighings, extras = read_post(cfg, code)
    new_t, new_w = changed_rows(trains, mine["t"]), changed_rows(weighings, mine["w"])
    if dry_run:
        return (f"DRY-RUN: {len(trains)} trains / {len(weighings)} weighings read; would send {len(new_t)} / {len(new_w)}; "
                f"last train id {max((t['src_id'] for t in trains), default=None)}")
    totals = send_changes(cfg, code, extras, new_t, new_w, mine, push_fn)
    mine["sig"], mine["full_at"] = signature, now
    return (f"read {len(trains)} / {len(weighings)}, sent {len(new_t)} / {len(new_w)}, backend changed {totals['trains_changed']} / "
            f"{totals['weighings_changed']}, orphaned {totals['weighings_orphaned']}, held back {totals['held']}, rematched {totals['rematched']}")


# ---------- main ----------

def write_health(cfg: Config, results: dict) -> None:
    try:
        cfg.state_dir.mkdir(parents=True, exist_ok=True)
        (cfg.state_dir / "health.json").write_text(json.dumps({"checked_at": time.time(), "posts": results}), encoding="utf-8")
    except OSError:
        pass


def healthcheck(cfg: Config) -> int:
    try:
        data = json.loads((cfg.state_dir / "health.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return 1
    fresh = time.time() - data.get("checked_at", 0) < HEALTH_MAX_AGE_S
    any_ok = any(v == "ok" for v in data.get("posts", {}).values())
    return 0 if fresh and any_ok else 1


def one_pass(cfg: Config, state: dict, dry_run: bool) -> bool:
    results, failed = {}, False
    for code in cfg.posts:  # one scale being down must not stop the other
        try:
            log.info("post %s: %s", code, run_post(cfg, code, state, dry_run))
            results[code] = "ok"
        except Exception as exc:  # noqa: BLE001 - keep the loop alive
            failed = True
            results[code] = "error"
            log.error("post %s: pass failed: %s", code, str(exc)[:300])
        if not dry_run:
            save_state(cfg.state_dir / "state.json", state)
    write_health(cfg, results)
    return not failed


def check(cfg: Config) -> int:
    bad = 0
    for code in cfg.posts:
        try:
            trains, weighings, _ = read_post(cfg, code)
            log.info("post %s: ok, %d trains (since %s), last id %s / %d weighings, last %s", code, len(trains), cfg.since,
                     max((t["src_id"] for t in trains), default=None), len(weighings), max((w["weighed_at"] for w in weighings), default=None))
        except Exception as exc:  # noqa: BLE001
            bad += 1
            log.error("post %s: FAILED %s", code, str(exc)[:300])
    return 1 if bad else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="TOIR scales reader")
    parser.add_argument("--once", action="store_true", help="one pass, then exit")
    parser.add_argument("--check", action="store_true", help="read both posts, print counts, send nothing")
    parser.add_argument("--dry-run", action="store_true", help="read and diff against the state, send nothing, do not touch the state")
    parser.add_argument("--healthcheck", action="store_true", help="exit 0 if a recent pass succeeded (docker HEALTHCHECK)")
    args = parser.parse_args(argv)
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s", stream=sys.stdout)
    cfg = Config.from_env()
    if args.healthcheck:
        return healthcheck(cfg)
    if args.check:
        return check(cfg)
    if not cfg.token and not args.dry_run:
        log.error("SCALES_INGEST_TOKEN is not set")
        return 2
    state = load_state(cfg.state_dir / "state.json")
    while True:
        ok = one_pass(cfg, state, args.dry_run)
        if args.once or args.dry_run:
            return 0 if ok else 1
        time.sleep(cfg.interval)


if __name__ == "__main__":
    raise SystemExit(main())
