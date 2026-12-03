import json
import subprocess
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import reader  # noqa: E402


def train_row(i, loco="405", weight="1671.450073", started="2026-11-30 10:34:14"):
    return {"Код состава": str(i), "Регистрация": "2026-11-30 00:00:00", "Номер состава": loco, "Количество вагонов": "15", "Вес": weight,
            "Вес по документам": "1575", "Начало взвешивания": started, "Конец взвешивания": "2026-11-30 10:38:28", "Код груза": "33",
            "Экскаватор": "1", "Код оператора": "31"}


def weighing_row(i, train, net="47.3"):
    return {"Код вагона": str(i), "Код состава": str(train), "Номер по порядку": "3", "Вагон": "60123456", "Брутто": "70.5", "Тара": "23.2",
            "Нетто": net, "Грузоподъемность": "65", "Перегруз": "0", "Скорость": "4.2", "Осей": "4", "Дата взвешивания": "2026-11-30 10:35:00"}


def make_cfg(tmp, **kw):
    base = dict(posts=["93"], mount_root=Path(tmp), url="http://backend:8000", token="x", interval=60, full_read_seconds=300,
                since=date(2025, 1, 1), state_dir=Path(tmp) / "state", mdb_timeout=5)
    base.update(kw)
    return reader.Config(**base)


class ParsingTests(unittest.TestCase):
    def test_train_fields_and_rounding(self):
        [t] = reader.parse_trains([train_row(289600)], date(2025, 1, 1))
        self.assertEqual(t["src_id"], 289600)
        self.assertEqual(t["loco_number"], "405")
        self.assertEqual(round(t["reported_weight_t"], 2), 1671.45)  # the backend rounds to 2 decimals
        self.assertEqual(t["started_at"], "2026-11-30T10:34:14")
        self.assertEqual(t["registered_on"], "2026-11-30")
        self.assertEqual(t["declared_wagons"], 15)

    def test_since_filter_and_missing_dates_dropped(self):
        rows = [train_row(1, started="2010-05-01 10:00:00"), train_row(2, started=""), train_row(3)]
        self.assertEqual([t["src_id"] for t in reader.parse_trains(rows, date(2025, 1, 1))], [3])

    def test_empty_values_become_none(self):
        row = train_row(5, loco="  ", weight="")
        [t] = reader.parse_trains([row], date(2025, 1, 1))
        self.assertIsNone(t["loco_number"])
        self.assertIsNone(t["reported_weight_t"])

    def test_weighing_fields(self):
        [w] = reader.parse_weighings([weighing_row(2692500, 289600)], date(2025, 1, 1))
        self.assertEqual((w["src_id"], w["train_src_id"], w["position"], w["axles"]), (2692500, 289600, 3, 4))
        self.assertEqual(round(w["net_t"], 2), 47.3)  # exact float32 value is passed on, the backend rounds

    def test_single_precision_restores_odbc_rounding(self):
        row = weighing_row(1, 1)
        row["Скорость"] = "2.835"  # mdbtools text of a float32; the exact value is 2.8350000381...
        [w] = reader.parse_weighings([row], date(2025, 1, 1))
        self.assertEqual(round(w["speed_kmh"], 2), 2.84)

    def test_missing_column_is_an_error(self):
        row = train_row(1)
        del row["Вес"]
        with self.assertRaises(reader.ReaderError):
            reader.require_columns([row], reader.TRAIN_COLS, "Составы")


class ExportTests(unittest.TestCase):
    def test_export_parses_csv_with_quoted_newlines(self):
        out = 'a,b\n1,"x\ny"\n'.encode("utf-8")
        with mock.patch.object(subprocess, "run", return_value=subprocess.CompletedProcess([], 0, out, b"")):
            rows = reader.export_table(Path("/x.mdb"), "T", 5)
        self.assertEqual(rows, [{"a": "1", "b": "x\ny"}])

    def test_export_failure_raises(self):
        with mock.patch.object(subprocess, "run", return_value=subprocess.CompletedProcess([], 1, b"", b"boom")):
            with self.assertRaises(reader.ReaderError):
                reader.export_table(Path("/x.mdb"), "T", 5)

    def test_export_timeout_raises(self):
        with mock.patch.object(subprocess, "run", side_effect=subprocess.TimeoutExpired("mdb-export", 5)):
            with self.assertRaises(reader.ReaderError):
                reader.export_table(Path("/x.mdb"), "T", 5)


class DiffAndSendTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.cfg = make_cfg(self.tmp.name)
        self.sent = []

    def fake_push(self, cfg, payload):
        self.sent.append(payload)
        return {"trains_changed": len(payload["trains"]), "weighings_changed": len(payload["weighings"]), "weighings_orphaned": 0, "rematched": 0}

    def test_second_pass_sends_nothing_new_and_edit_is_resent(self):
        trains = reader.parse_trains([train_row(i) for i in range(1, 4)], date(2025, 1, 1))
        mine = {"t": {}, "w": {}}
        reader.send_changes(self.cfg, "93", {}, reader.changed_rows(trains, mine["t"]), [], mine, self.fake_push)
        self.assertEqual(len(self.sent[0]["trains"]), 3)
        self.assertEqual(reader.changed_rows(trains, mine["t"]), [])
        edited = reader.parse_trains([train_row(1, loco="406"), train_row(2), train_row(3)], date(2025, 1, 1))
        self.assertEqual([t["src_id"] for t in reader.changed_rows(edited, mine["t"])], [1])

    def test_chunking_trains_before_weighings(self):
        trains = [{"src_id": i, "x": 1} for i in range(1200)]
        weighings = [{"src_id": i, "y": 1, "train_src_id": i % 1200} for i in range(3500)]
        mine = {"t": {}, "w": {}}
        reader.send_changes(self.cfg, "93", {"cargo": [{"code": 1, "name": "a"}]}, trains, weighings, mine, self.fake_push)
        kinds = ["t" if p["trains"] else "w" for p in self.sent]
        self.assertEqual(kinds, ["t", "t", "t", "w", "w"])
        self.assertIn("cargo", self.sent[0])
        self.assertNotIn("cargo", self.sent[1])
        self.assertTrue(all(len(p["trains"]) <= 500 and len(p["weighings"]) <= 3000 for p in self.sent))

    def test_weighing_without_known_train_is_held_back_then_sent(self):
        mine = {"t": {}, "w": {}}
        orphan = {"src_id": 10, "train_src_id": 777, "y": 1}
        totals = reader.send_changes(self.cfg, "93", {}, [], [orphan], mine, self.fake_push)
        self.assertEqual(totals["held"], 1)
        self.assertEqual(mine["w"], {})  # NOT remembered: the backend would have dropped it
        self.assertEqual(self.sent, [{"post": "93", "mode": "live", "trains": [], "weighings": []}])  # only the heartbeat went out
        reader.send_changes(self.cfg, "93", {}, [{"src_id": 777, "a": 1}], [orphan], mine, self.fake_push)  # the train appears
        self.assertIn("10", mine["w"])
        self.assertEqual(self.sent[-1]["weighings"], [orphan])

    def test_backend_reported_orphans_are_not_remembered(self):
        mine = {"t": {"5": "x"}, "w": {}}
        weighings = [{"src_id": 1, "train_src_id": 5}]
        reader.send_changes(self.cfg, "93", {}, [], weighings, mine, lambda cfg, p: {"weighings_orphaned": 1})
        self.assertEqual(mine["w"], {})  # e.g. DB restored from an older dump than the state file: retried next pass

    def test_failure_keeps_state_of_accepted_chunks_only(self):
        trains = [{"src_id": i, "x": 1} for i in range(1200)]
        mine = {"t": {}, "w": {}}
        calls = {"n": 0}

        def flaky(cfg, payload):
            calls["n"] += 1
            if calls["n"] == 2:
                raise reader.ReaderError("backend down")
            return {}

        with self.assertRaises(reader.ReaderError):
            reader.send_changes(self.cfg, "93", {}, trains, [], mine, flaky)
        self.assertEqual(len(mine["t"]), 500)  # only the first chunk is remembered; the rest is re-sent next pass

    def test_nothing_changed_sends_heartbeat(self):
        mine = {"t": {}, "w": {}}
        reader.send_changes(self.cfg, "93", {}, [], [], mine, self.fake_push)
        self.assertEqual(self.sent, [{"post": "93", "mode": "live", "trains": [], "weighings": []}])


class RunPostTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        (Path(self.tmp.name) / "93").mkdir()
        (Path(self.tmp.name) / "93" / reader.MDB_NAME).write_bytes(b"x" * 10)
        self.cfg = make_cfg(self.tmp.name)
        self.sent = []

    def push_fn(self, cfg, payload):
        self.sent.append(payload)
        return {"trains_changed": len(payload["trains"]), "weighings_changed": len(payload["weighings"]), "weighings_orphaned": 0, "rematched": 0}

    def test_full_read_then_unchanged_file_is_heartbeat_only(self):
        read = ([{"src_id": 1, "a": 1}], [{"src_id": 9, "train_src_id": 1}], {})
        state = {}
        with mock.patch.object(reader, "read_post", return_value=read) as rp:
            reader.run_post(self.cfg, "93", state, push_fn=self.push_fn, now=1000)
            self.assertEqual(rp.call_count, 1)
            msg = reader.run_post(self.cfg, "93", state, push_fn=self.push_fn, now=1100)  # same mtime/size, < 300 s
            self.assertEqual(rp.call_count, 1)
            self.assertIn("heartbeat", msg)
            reader.run_post(self.cfg, "93", state, push_fn=self.push_fn, now=1400)  # full re-read after 300 s even if unchanged
            self.assertEqual(rp.call_count, 2)

    def test_dry_run_sends_nothing(self):
        with mock.patch.object(reader, "read_post", return_value=([{"src_id": 1}], [], {})):
            msg = reader.run_post(self.cfg, "93", {}, dry_run=True, push_fn=self.push_fn)
        self.assertEqual(self.sent, [])
        self.assertTrue(msg.startswith("DRY-RUN"))

    def test_missing_mount_raises_and_other_post_continues(self):
        cfg = make_cfg(self.tmp.name, posts=["97", "93"])
        state = {}
        with mock.patch.object(reader, "read_post", return_value=([], [], {})), mock.patch.object(reader, "push", side_effect=self.push_fn):
            ok = reader.one_pass(cfg, state, dry_run=False)
        self.assertFalse(ok)  # 97 has no mount
        self.assertTrue(any(p["post"] == "93" for p in self.sent))
        health = json.loads((cfg.state_dir / "health.json").read_text())
        self.assertEqual(health["posts"], {"97": "error", "93": "ok"})
        self.assertEqual(reader.healthcheck(cfg), 0)  # one post alive is enough for the docker healthcheck


if __name__ == "__main__":
    unittest.main()
