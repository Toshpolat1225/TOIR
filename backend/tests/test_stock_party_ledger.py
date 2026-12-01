"""1C «Ведомость по партиям товаров» -> one stock record per (warehouse, item, unit). No database needed."""
from datetime import date

from app.services.stock_import import is_party_ledger, parse_party_ledger


def _ledger() -> list[list[str]]:
    head = [[""] * 18 for _ in range(12)]
    head[3][2] = "Период: 13.11.2026 - 25.11.2026"
    head[10] = ["Склад", "Счет учета", "", "Номенклатура, Артикул", "", "", "Характеристика", "Единица для отчетов", "Аналитика учета партий",
                "Цена", "Начальный остаток", "", "Приход", "", "Расход", "", "Конечный остаток", ""]
    head[11] = [""] * 10 + ["Количество", "Себестоимость", "Количество", "Себестоимость", "Количество", "Себестоимость", "Количество", "Себестоимость"]
    lines = [
        ["31 3330", "10.10", "", "Болт М10 ГОСТ, 11040462", "", "", "", "шт", "30.06.2026", "10", "5", "50", "", "", "2", "20", "3", "30"],
        ["31 3330", "10.10", "", "Болт М10 ГОСТ, 11040462", "", "", "", "шт", "01.09.2026", "10", "", "", "", "", "", "", "4", "40"],
        ["31 3330", "10.10", "", "Масло моторное", "", "", "", "кг", "01.09.2026", "5", "", "", "", "", "", "", "", ""],
        ["31 3330", "10.10", "", "Итого", "", "", "", "", "", "", "", "", "", "", "", "", "", ""],
    ]
    return head + [[str(c) for c in r] for r in lines]


def test_detects_the_1c_party_ledger():
    assert is_party_ledger(_ledger())


def test_sums_batch_lines_and_skips_empty_and_totals():
    records, invalid, skipped = parse_party_ledger(_ledger(), as_of=date(2026, 11, 25))
    assert invalid == []
    assert len(records) == 1  # two batch lines of the same item are one record; the empty-stock line is skipped
    rec = records[0]
    assert rec["name"] == "Болт М10 ГОСТ, 11040462"
    assert rec["code"] == "11040462"  # the article after the last comma
    assert rec["unit"] == "шт"
    assert rec["warehouse"] == "31 3330"
    assert float(rec["qty"]) == 7.0  # 3 + 4
    assert rec["as_of"] == date(2026, 11, 13)  # the «Период» date of the report wins


def test_negative_closing_quantity_is_reported_not_written():
    rows = _ledger()
    rows[12] = ["31 3330", "10.10", "", "Кислота", "", "", "", "т", "01.09.2026", "5", "", "", "", "", "", "", "-2", "-10"]
    records, invalid, _ = parse_party_ledger(rows, as_of=date(2026, 11, 25))
    assert any(i["name"] == "Кислота" and "отрицательный" in i["reason"] for i in invalid)
    assert all(r["name"] != "Кислота" for r in records)


def test_catalogue_items_keep_the_article_in_code_not_in_name():
    from app.services.nomenclature_import import plan_items

    records, _, _ = parse_party_ledger(_ledger(), as_of=date(2026, 11, 25))
    items = plan_items(records + records)  # the same item twice (another warehouse) is one catalogue item
    assert items == [{"name": "Болт М10 ГОСТ", "code": "11040462", "unit": "шт"}]
