#!/usr/bin/env python3
"""Builds the READY (staging) bundle from the engineers' documents. READ-ONLY: writes only CSV/JSON files, never touches the DB.

Input : TSV dumps of the xls/xlsx files (made by scripts/import_prep/dump_docs.py) in --dump, DB snapshots in --snap.
Output: import_docs/_ready/*.csv   (see README_READY.md written next to them)
Stdlib only.
"""
import argparse, csv, datetime as dt, glob, json, re, sys
from collections import Counter, defaultdict
from pathlib import Path

TODAY = dt.date(2026, 12, 4)
ap = argparse.ArgumentParser()
ap.add_argument("--dump", required=True)
ap.add_argument("--snap", required=True)  # dbassets.txt (type|inv|acc|serial|year|model|status|prov|last|id)
ap.add_argument("--out", required=True)
a = ap.parse_args()
D, OUT = Path(a.dump), Path(a.out)
OUT.mkdir(parents=True, exist_ok=True)


def tsv(pattern):
    f = glob.glob(str(D / pattern))
    if len(f) != 1:
        sys.exit(f"expected 1 file for {pattern}, got {f}")
    return [l.rstrip("\n").split("\t") + [""] * 14 for l in open(f[0], encoding="utf-8")]


def write(name, rows, cols):
    with open(OUT / name, "w", newline="", encoding="utf-8-sig") as h:
        w = csv.DictWriter(h, fieldnames=cols, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)
    print(f"{name}: {len(rows)} rows")


def num(s):
    return float(s.replace(",", "."))


def fnum(x):
    return "" if x is None else (str(int(x)) if float(x) == int(x) else f"{x:.2f}".rstrip("0").rstrip("."))


# ------------------------------------------------------------------ 1. INTERVALS
UNIT_DAYS = {"год": 365.0, "года": 365.0, "лет": 365.0, "месяц": 365.0 / 12, "суток": 1.0, "сутки": 1.0, "кун": 1.0}
WT_LOCO = {"КР-2": "КР", "ТР-1": "ТР-1", "ТР-2": "ТР-2", "ТР-3": "ТР-3", "ТО-1": "ТО-1", "ТО-2": "ТО-2", "ТО-3": "ТО-3", "СР": "СР", "КР": "КР"}
WT_WAGON = {"КР": "КРВ", "ДР": "ДР", "Проф.рем. (ВРП)": "ВРП*", "ТО (ПТОВ)": "ТОВ*"}  # * = work type does not exist yet, to be created
FAMILY = [  # (regex on transport text, asset_type, system model names it applies to, note)
    (r"ПЭ2М|ПЭ2У", "locomotive", "ПЭ-2м;ПЭ-2у;МПЭ-2у", ""),
    (r"EL-1", "locomotive", "", "в системе нет электровоза EL-1"),
    (r"Тепловоз ТЭМ", "diesel", "ТЭМ2;ТЭМ 2У;ТЭМ2УМ;ТЭМ18;ТЭМ18 ДМ", "ТЭМ18/ТЭМ18ДМ: норма написана для 'ТЭМ'; применение по аналогии, подтвердить"),
    (r"2ТЭ116", "diesel", "2ТЭ116", ""),
    (r"2ВС-105", "wagon", "2ВС-105", ""),
    (r"6ВС-60|7ВС-60", "wagon", "6ВС-60", ""),
    (r"Хоппер", "hopper*", "Хоппер-дозатор", "в системе нет типа/моделей хоппер-дозатор"),
    (r"Платформ", "platform", "13-401", ""),
    (r"Цистерн", "tank_car", "№15-1402;№15-1407;№15-1548;№15-9724;№15-9726;двух осной", ""),
]


def family(text):
    for rx, at, models, note in FAMILY:
        if re.search(rx, text):
            return at, models, note
    return "", "", "в системе нет такой техники (кран/путевая машина/автотехника)"


def conv(value, unit):
    return None if value is None else round(value * UNIT_DAYS.get(unit, 0) or 0, 1) or None


def parse_period(text, unit):
    """-> dict(kind,min,max,unit,condition,note). kind: range | single | limit_by_condition | by_condition | text_only | none."""
    t = re.sub(r"\s+", " ", text.strip())
    if t in ("", "-"):
        return dict(kind="none")
    m = re.search(r"не более\s*(\d+(?:[.,]\d+)?)\s*(лет|года|год)", t)
    if t.lower().startswith("по тех"):
        return dict(kind="limit_by_condition", max=num(m.group(1)) if m else None, unit="год", note=t)
    m2 = re.match(r"^(.*?)\(([^)]*)\)\s*$", t)
    if m2 and re.search(r"(год|лет|месяц|сут)", m2.group(2)):
        days = 0.0
        for n, u in re.findall(r"(\d+(?:[.,]\d+)?)\s*(год|года|лет|месяц\w*|сут\w*)", m2.group(2)):
            days += num(n) * (365 if u.startswith(("год", "лет")) else 365 / 12 if u.startswith("месяц") else 1)
        return dict(kind="by_condition", min=days, max=days, unit="сутки", condition=m2.group(1).strip())
    nums = re.findall(r"\d+(?:[.,]\d+)?", t)
    if "÷" in t and len(nums) == 2 and re.fullmatch(r"[\d.,]+\s*÷\s*[\d.,]+", t):
        return dict(kind="range", min=num(nums[0]), max=num(nums[1]), unit=unit)
    if len(nums) == 1 and re.fullmatch(r"[\d.,]+", t):
        return dict(kind="single", min=num(nums[0]), max=num(nums[0]), unit=unit)
    return dict(kind="text_only", note=t)


def build_intervals():
    out = []
    sheets = [("S0_под состав", 2019, "ППР 2019 (приложение №1; = PDF)", 13), ("S2_коректировка", 2016, "ППР 2016 (коррект. тепловозов)", 13),
              ("S1_жд краны", 2013, "ППР 2013 (краны)", 16), ("S3_Авт.трактор", 2020, "ППР 2020 (автотракторная техника)", 13)]
    for pat, year, label, first in sheets:
        rows = tsv(f"001*__{pat}*.tsv" if not pat.startswith(("S0", "S2")) else ("001*__S0_*.tsv" if pat.startswith("S0") else "001*__S2_*.tsv"))
        transport = repair = unit = ""
        for p in rows:
            if int(p[0]) < first:
                continue
            if p[1].startswith(("Зам.главного", "И.о.", "И.о")) or (not p[1] and not p[2] and not p[4]):
                continue
            if p[1].strip():
                transport = re.sub(r"\s+", " ", p[1]).strip()
            if p[2].strip():
                repair = p[2].strip()
            if p[3].strip():
                unit = p[3].strip()
            if not (p[4].strip() or p[2].strip()):
                continue
            at, models, fnote = family(transport)
            r = parse_period(p[4], unit)
            dur = p[5].strip() if year != 2020 else ""
            is_wagon = at in ("wagon", "hopper*", "platform", "tank_car")
            code = (WT_WAGON if is_wagon else WT_LOCO).get(repair, "")
            if at == "" and repair in WT_LOCO:
                code = ""  # cranes / machines: not in system
            kind = {"limit_by_condition": "limit_max", "range": "plan_range", "single": "plan_single", "by_condition": "plan_by_condition",
                    "text_only": "text_only", "none": "none"}[r["kind"]]
            mn, mx, u = r.get("min"), r.get("max"), r.get("unit", unit)
            days_min = conv(mn, u) if u in UNIT_DAYS else None
            days_max = conv(mx, u) if u in UNIT_DAYS else None
            hours = ""
            if u == "час":
                hours = fnum(mn)
            elif year in (2013, 2020) and u in ("м/ч", "часов/работаы", "км/пробег") and mn:
                hours = fnum(mn)
            note = " | ".join(x for x in (fnote, r.get("note", "") if kind == "limit_max" else "", "" if code or not at else "код работы не найден в work_types") if x)
            out.append(dict(source_doc=label, version_year=year, source_row=p[0], transport=transport, asset_type=at, applies_to_models=models,
                            repair_raw=repair, work_type_code=code, kind=kind, condition=r.get("condition", ""), unit=u,
                            min_value=fnum(mn), max_value=fnum(mx), min_days=fnum(days_min), max_days=fnum(days_max), interval_hours=hours,
                            duration_h=dur if re.fullmatch(r"[\d.,]+", dur) else "", raw_text=re.sub(r"\s+", " ", p[4]).strip()[:200], note=note))
    # wagon "ИНТЕРВАЛ РЕМОНТ" (plan ranges) -------------------------------------------------
    rows = tsv("вагон__Norma_2027_*__S1_*.tsv")
    byrow = {int(p[0]): p for p in rows}
    wmap = {"2ВС-105": "2ВС-105", "6ВС-60": "6ВС-60", "Хоппер": "Хоппер", "Платформа": "Платформ", "Цистерна": "Цистерн"}
    rep = {"КАПИТАЛЬНЫЙ": ("КРВ", "КР"), "ДЕПОВСКОЙ": ("ДР", "ДР"), "ПРОФИЛАКТИЧЕСКИЙ": ("ВРП*", "Проф.рем. (ВРП)"), "ТЕХНИЧЕСКИЙ": ("ТОВ*", "ТО (ПТОВ)")}
    for c in range(2, 16):
        place, name, kindtxt = (byrow[r][c].replace("⏎", " ").strip() for r in (3, 4, 5))
        code, raw = next((v for k, v in rep.items() if kindtxt.startswith(k)), ("", kindtxt))
        at, models, fnote = family(name)
        for rown, purpose in ((6, "руда, шлак"), (7, "хозяйственные перевозки")):
            t = byrow[rown][c].strip()
            if not t:
                continue
            nums = [num(x) for x in re.findall(r"\d+(?:[.,]\d+)?", t)]
            unit_hint = "год" if "йил" in t else "месяц" if "ой" in t else "сутки" if "кун" in t else ""
            avg = re.search(r"ўртача\s*(\d+(?:[.,]\d+)?)\s*(йил|кун)", t)
            rng = re.match(r"(\d+(?:[.,]\d+)?)[- ]*(йил|ой|кун)\w*\s*дан\s*-?\s*(\d+(?:[.,]\d+)?)", t)
            mn = num(rng.group(1)) if rng else (nums[0] if nums else None)
            mx = num(rng.group(3)) if rng else mn
            d_unit = unit_hint or "год"
            out.append(dict(source_doc="Interval remonta vagonov (Norma_2027)", version_year=2027, source_row=f"кол.{c}/стр.{rown}", transport=name,
                            asset_type=at, applies_to_models=models, repair_raw=raw, work_type_code=code, kind="plan_range" if mx != mn else "plan_single",
                            condition=f"{purpose}; место: {place}", unit=d_unit, min_value=fnum(mn), max_value=fnum(mx), min_days=fnum(conv(mn, d_unit)),
                            max_days=fnum(conv(mx, d_unit)), interval_hours="", duration_h="",
                            raw_text=t, note=("среднее по документу: " + avg.group(1) + " " + avg.group(2)) if avg else fnote))
    cols = "source_doc version_year source_row transport asset_type applies_to_models repair_raw work_type_code kind condition unit min_value max_value min_days max_days interval_hours duration_h raw_text note".split()
    write("01_intervals_ready.csv", out, cols)
    return out


# ------------------------------------------------------------------ DB snapshot
db = [dict(zip("type inv acc serial year model status prov last id".split(), l.rstrip("\n").split("|"))) for l in open(a.snap, encoding="utf-8")]
db_by_inv = defaultdict(list)
for d in db:
    db_by_inv[d["inv"]].append(d)


# ------------------------------------------------------------------ wagon cards
def parse_date(s):
    s = (s or "").strip().rstrip(".")
    if not s or s in ("-", "+"):
        return None, "empty"
    if re.fullmatch(r"\d{5}(\.\d+)?", s):
        return dt.date(1899, 12, 30) + dt.timedelta(days=int(float(s))), "ok"
    m = re.fullmatch(r"(\d{1,2})[.,/](\d{1,2})[.,/](\d{4}|\d{2})", s)
    if m:
        y = int(m[3]) + (2000 if len(m[3]) == 2 else 0)
        try:
            return dt.date(y, int(m[2]), int(m[1])), "ok" if len(m[3]) == 4 else "ok_2digit_year"
        except ValueError:
            return None, "invalid_date"
    return None, "unparsed"


MONTHS = {"январь": 1, "февраль": 2, "март": 3, "апрель": 4, "май": 5, "июнь": 6, "июль": 7, "август": 8, "сентябрь": 9, "октябрь": 10, "ноябрь": 11, "декабрь": 12}
CARD = {"2ВС-105": ("S0_2ВС-105", dict(zav=5, inv=6, year=7, zh=8, app=9, dr=10, kr=11, life=12, ext=14, dec=15, by=16, model=3)),
        "6ВС-60": ("S2_6ВС-60", dict(zav=5, inv=6, year=7, zh=8, app=10, dr=13, kr=14, life=11, ext=15, dec=16, by=17, model=3)),
        "Платформа": ("S3_Платформа", dict(zav=5, inv=6, year=7, zh=9, app=10, dr=13, kr=14, life=11, ext=15, dec=16, by=17, model=3)),
        "Хоппера": ("S4_Хоппера", dict(zav=5, inv=7, year=8, zh=6, app=10, dr=13, kr=14, life=11, ext=15, dec=16, by=17, model=3)),
        "Цистерна": ("S5_Цистерна", dict(zav=3, inv=4, year=5, zh=7, app=10, dr=11, kr=13, life=8, ext=15, dec=16, by=17, model=2))}
cards = []
for typ, (sh, c) in CARD.items():
    for p in tsv(f"вагон__Электрон картотека*__{sh}.tsv"):
        if re.fullmatch(r"\d+", p[1].strip()) and p[c["inv"]].strip():
            w = {k: p[v].strip() for k, v in c.items()}
            w.update(type=typ, row=p[0])
            cards.append(w)
inv_count = Counter((w["type"], w["inv"]) for w in cards)


def build_fleet_additions():
    rows = []
    sysmodels = {"Платформа": "platform", "Цистерна": "tank_car"}
    for w in cards:
        at = {"Хоппера": "hopper*", "Платформа": "platform", "Цистерна": "tank_car"}.get(w["type"])
        if not at:
            continue
        exist = [d for d in db_by_inv.get(w["inv"], []) if d["type"] == sysmodels.get(w["type"], "")]
        if exist:
            continue
        rows.append(dict(inv_number=w["inv"], asset_type=at, model=w["model"], serial_number=w["zav"], year_built=w["year"], section=w["zh"],
                         application=w["app"], source=f"картотека/{w['type']}/стр.{w['row']}",
                         problem="inv повторяется в картотеке" if inv_count[(w["type"], w["inv"])] > 1 else "",
                         note="hopper: в системе нет типа" if at == "hopper*" else ("участок ЖДЦ-4 не описан в документах" if w["zh"] == "ЖДЦ-4" else "")))
    write("02_fleet_additions_ready.csv", rows, "inv_number asset_type model serial_number year_built section application source problem note".split())


def build_service_life():
    rows = []
    for w in cards:
        try:
            life_end = int(float(w["life"]))
        except ValueError:
            life_end = None
        raw = w["ext"]
        d, st = parse_date(raw)
        m = re.match(r"([А-Яа-яЁё]+)\s*(\d{4})", raw)
        if d is None and m and m[1].lower() in MONTHS:
            y, mo = int(m[2]), MONTHS[m[1].lower()]
            d, st = (dt.date(y + (mo == 12), mo % 12 + 1, 1) - dt.timedelta(days=1)), "month_only_end_of_month"
        expired_life = life_end is not None and life_end <= TODAY.year
        if not raw:
            status = "service_life_expired_NO_extension" if expired_life else "service_life_ok"
        elif d is None:
            status = "text_basis_no_date"
        else:
            status = "extension_valid" if d >= TODAY else "extension_EXPIRED"
        rows.append(dict(inv_number=w["inv"], type=w["type"], serial=w["zav"], year_built=w["year"], service_life_end_year=life_end or "",
                         extension_raw=raw, extension_until=d.isoformat() if d else "", date_quality=st, decision_no=w["dec"], extended_by=w["by"],
                         status=status, in_system="yes" if any(x["type"] in ("wagon", "platform", "tank_car") for x in db_by_inv.get(w["inv"], [])) else "no",
                         source_row=w["row"]))
    write("03_service_life_ready.csv", rows, "inv_number type serial year_built service_life_end_year extension_raw extension_until date_quality decision_no extended_by status in_system source_row".split())


def build_baselines():
    good, rej = [], []

    def add(inv, code, raw, src, kind_note="", typ=""):
        d, st = parse_date(raw)
        tgt = [x for x in db_by_inv.get(inv, [])]
        base = dict(inv_number=inv, interval_code=code, done_at="", note=src, source=src, raw_date=raw, status="", problem="")
        if st in ("empty", "invalid_date", "unparsed") or d is None:
            rej.append({**base, "problem": {"empty": "дата пустая", "invalid_date": "несуществующая дата", "unparsed": "дата не распознана"}[st]})
            return
        if d > TODAY:
            rej.append({**base, "done_at": d.isoformat(), "problem": "дата в будущем"})
            return
        if st == "ok_2digit_year":
            base["problem"] = "год из 2 цифр прочитан как 20xx"
        if not tgt:
            rej.append({**base, "done_at": d.isoformat(), "problem": "inv нет в системе (сначала 02_fleet_additions)"})
            return
        if len(tgt) > 1:
            base["problem"] = (base["problem"] + "; " if base["problem"] else "") + "inv в системе повторяется - importer откажет"
        base["done_at"] = d.isoformat()
        not_loco = any(x["type"] not in ("diesel", "locomotive") for x in tgt)
        base["status"] = "ready" if not code.endswith("*") and not not_loco else "blocked: для вагонов нет интервала в maintenance_intervals" + (" и нет вида работ " + code if code.endswith("*") else "")
        good.append(base)

    # locomotives
    park = {}
    for p in tsv("Парк приписки*__S0_*.tsv"):
        if p[1].isdigit() and int(p[1]) <= 35:
            park[p[3]] = p[5]
    for p in tsv("Последние ремонты*__S0_*.tsv"):
        if p[1].isdigit() and int(p[1]) <= 35:
            inv = park.get(p[2], "")
            for col, code in ((5, "ТР-3"), (6, "КР"), (7, "ТР-1")):
                v = p[col].strip()
                if v and v not in ("-", "Неисправен"):
                    add(inv, code, v, f"Последние ремонты тепловозов/{'ТР-3' if col == 5 else 'КР-2' if col == 6 else 'ТР-1'}/зав.{p[2]}")
                elif v == "Неисправен":
                    rej.append(dict(inv_number=inv, interval_code=code, raw_date=v, source=f"зав.{p[2]}", problem="ТР-1: 'Неисправен' (нет даты)"))
    # wagons from cards: ДР / КР
    for w in cards:
        if inv_count[(w["type"], w["inv"])] > 1:
            rej.append(dict(inv_number=w["inv"], interval_code="ДР/КРВ", raw_date=f"{w['dr']} / {w['kr']}", source=f"картотека/{w['type']}/стр.{w['row']}",
                            problem="inv повторяется в картотеке - нужно решение"))
            continue
        add(w["inv"], "ДР", w["dr"], f"картотека/{w['type']}/ДР/стр.{w['row']}")
        if w["kr"]:
            add(w["inv"], "КРВ", w["kr"], f"картотека/{w['type']}/КР/стр.{w['row']}")
    # ВРП / ПТОВ journals
    for pat, ic, dc, code, lab in (("вагон__ЖДЦ-1 ВРП*", 5, 8, "ВРП*", "ЖДЦ-1 ВРП"), ("вагон__ЖДЦ-1 ПТОВ*", 5, 8, "ТОВ*", "ЖДЦ-1 ПТОВ"),
                                   ("вагон__ЖДЦ-2 ВРП*__S0_*", 5, 7, "ВРП*", "ЖДЦ-2 ВРП 2ВС-105"), ("вагон__ЖДЦ-2 ВРП*__S1_*", 5, 7, "ВРП*", "ЖДЦ-2 ВРП 6ВС-60"),
                                   ("вагон__ЖДЦ-2 ВРП*__S2_*", 5, 7, "ВРП*", "ЖДЦ-2 ВРП хоппер")):
        seen = Counter()
        rows = tsv(pat + ".tsv" if "__S" in pat else pat + "__S0_*.tsv")
        for p in rows:
            if re.fullmatch(r"\d+", p[1].strip()) and p[ic].strip():
                seen[p[ic].strip()] += 1
        for p in rows:
            if re.fullmatch(r"\d+", p[1].strip()) and p[ic].strip():
                inv = p[ic].strip()
                if seen[inv] > 1:
                    rej.append(dict(inv_number=inv, interval_code=code, raw_date=p[dc], source=f"{lab}/стр.{p[0]}", problem="inv повторяется в файле"))
                    continue
                add(inv, code, p[dc], f"{lab}/стр.{p[0]}")
    cols = "inv_number interval_code done_at note status problem source raw_date".split()
    write("04_baseline_ready.csv", [g for g in good if g["status"] == "ready"], cols)
    write("04b_baseline_blocked.csv", [g for g in good if g["status"] != "ready"], cols)
    write("04c_baseline_rejected.csv", rej, cols)


NEW_NORMS = [  # (file pattern, sheet pattern, csv name, work_type_code, asset_type, model_name, basis, note)
    ("вагон__Норма_2027_ДР_хоппер*__S1_*", "ДР_хоппер-дозатор.csv", "ДР", "hopper*", "", "per_repair", "тип 'hopper' в системе не создан"),
    ("вагон__Норма_2027_КР_хоппер*__S1_*", "КР_хоппер-дозатор.csv", "КРВ", "hopper*", "", "per_repair", "тип 'hopper' в системе не создан"),
    ("вагон__Норма_2026_Проф.ремонт_хоппер*__S1_*", "ВРП_хоппер-дозатор.csv", "ВРП*", "hopper*", "", "per_repair", "нет вида работ ВРП и типа hopper"),
    ("вагон__Норма_2026_Проф.ремонт_2ВС-105*__S1_*", "ВРП_2ВС-105.csv", "ВРП*", "wagon", "2ВС-105", "per_repair", "нет вида работ ВРП; лист S1 (2026); лист 'Лист1' = 2017, устарел"),
    ("вагон__Норма_2026_Проф.ремонт_6ВС-60*__S1_*", "ВРП_6ВС-60.csv", "ВРП*", "wagon", "6ВС-60", "per_repair", "нет вида работ ВРП; лист 'Лист2' (2026); 'Лист1' = 2018, устарел"),
    ("вагон__Норма_2026_1-ТЙЦ_ПТОВ*__S1_*", "ТОВ_2ВС-105_месяц_ЖДЦ-1.csv", "ТОВ*", "wagon", "2ВС-105", "per_month_per_unit", "НОРМА НА МЕСЯЦ ВСЕГО УЧАСТКА (1-ТЙЦ), не на 1 вагон: basis per_month_per_unit не подходит - решить"),
]


def build_new_norms():
    outd = OUT / "norms_new"
    outd.mkdir(exist_ok=True)
    manifest = []
    for pat, name, wt, at, model, basis, note in NEW_NORMS:
        rows = tsv(pat + ".tsv")
        h = next(i for i, p in enumerate(rows) if p[1].strip() == "№")
        items, section, last_main, seq = [], "materials", None, 0
        for p in rows[h + 1:]:
            nm, unit, qty, code = p[3].strip(), p[4].strip(), p[5].strip(), p[2].strip()
            if re.match(r"(ИЧТБ|ВХ|1-ТЙЦ|2-ТЙЦ)", nm or p[2].strip()):
                break
            head = (nm or code).lower()
            if not qty and not unit:
                if "запасн" in head or "эхтиёт" in head:
                    section = "spare_parts"
                elif "материал" in head:
                    section = "materials"
                continue
            if not nm:
                nm = code  # some rows keep the name in the code column
                code = ""
            seq += 1
            alt = (not p[1].strip()) and re.match(r"(при замене|допускается|или)", nm.lower())
            if not p[1].strip() and not alt:
                alt = last_main is not None  # numberless row with quantity directly under a main item = its alternative
            if not alt:
                last_main = seq
            items.append(dict(seq=seq, parent_seq=last_main if alt else "", section=section, group_name="", name=re.sub(r"\s+", " ", nm.replace("⏎", " ")).strip(),
                              unit=unit, quantity_text=qty, note=("код номенклатуры: " + code) if code else "", source_no=p[1].strip()))
        bad = [i for i in items if not re.search(r"\d", i["quantity_text"])]
        write("norms_new/" + name, items, "seq parent_seq section group_name name unit quantity_text note source_no".split())
        manifest.append(dict(file=name, work_type_code=wt, asset_type=at, model_name=model, basis=basis, source_file=pat.split("__")[1].split("*")[0],
                             items=len(items), main_items=sum(1 for i in items if not i["parent_seq"]), items_without_number=len(bad), blocked_note=note))
    (OUT / "norms_new" / "manifest_draft.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    build_new_norms()
    build_intervals()
    build_fleet_additions()
    build_service_life()
    build_baselines()
