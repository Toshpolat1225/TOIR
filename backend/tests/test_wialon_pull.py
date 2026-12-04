import asyncio
import io
import json
import logging
import unittest
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from urllib.parse import parse_qs, urlparse

import httpx
from fastapi import HTTPException
from pydantic import SecretStr

from app.core.config import Settings
from app.integrations.wialon_client import (
    SEARCH_FLAGS,
    UnitSearchFlags,
    WialonClient,
    WialonClientError,
    WialonUnit,
    diagnostic_counter,
    item_field_names,
    parse_units,
)
from app.services import assets, wialon


class WialonClientTests(unittest.IsolatedAsyncioTestCase):
    def test_search_flags_match_official_unit_format_flags(self):
        self.assertEqual(int(UnitSearchFlags.BASE), 0x00000001)
        self.assertEqual(int(UnitSearchFlags.LAST_MESSAGE_AND_POSITION), 0x00000400)
        self.assertEqual(int(UnitSearchFlags.COUNTERS), 0x00002000)
        self.assertEqual(SEARCH_FLAGS, 0x00002401)

    def test_wialon_counter_names_parse_mileage_and_engine_hours(self):
        item = {"cnm": 12345.6, "cneh": 789.5}
        parsed = parse_units({"items": [{"id": 1, "nm": "Unit", **item}]})
        self.assertEqual(parsed[0].mileage, Decimal("12345.6"))
        self.assertEqual(
            diagnostic_counter(item, counter="mileage"),
            ("cnm", Decimal("12345.6")),
        )
        self.assertEqual(
            diagnostic_counter(item, counter="engine_hours"),
            ("cneh", Decimal("789.5")),
        )

    def test_probe_reports_raw_and_assumed_kilometers_and_field_names_only(self):
        from app.cli import _probe_unit

        probe = _probe_unit(
            {
                "id": 71,
                "nm": "Локомотив 71",
                "mu": 1,
                "cnm": 100,
                "cneh": 20,
                "lmsg": {"t": 1_782_000_000, "pos": {"x": 69.2, "y": 41.3, "s": 15}},
            }
        )
        self.assertEqual(probe["mileage"]["raw"], "100")
        self.assertEqual(probe["mileage"]["estimated_km"], "160.934400")
        self.assertIn("mil deb faraz", probe["mileage"]["assumption"])
        self.assertIn("lmsg.pos.x", probe["field_names"])
        self.assertEqual(probe["engine_hours"]["raw"], "20")
        self.assertEqual(probe["speed"], "15")
        self.assertTrue(probe["position_present"])
        self.assertNotIn("token", " ".join(probe["field_names"]).lower())

    async def test_diagnostic_fetch_makes_one_login_and_one_search(self):
        services: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            form = parse_qs(request.content.decode())
            service = form["svc"][0]
            services.append(service)
            if service == "token/login":
                return httpx.Response(200, json={"eid": "private-session"})
            if service == "core/search_items":
                return httpx.Response(200, json={"items": [{"id": 1, "nm": "Test"}]})
            return httpx.Response(200, json={"error": 0})

        client = WialonClient(
            "https://gps.agmk.uz",
            "private-token",
            transport=httpx.MockTransport(handler),
        )
        items = await client.fetch_diagnostic_items()
        self.assertEqual(services, ["token/login", "core/search_items", "core/logout"])
        self.assertEqual(items, [{"id": 1, "nm": "Test"}])
        self.assertNotIn("private-session", json.dumps(items))

    async def test_diagnostic_fetch_accepts_empty_item_list(self):
        def handler(request: httpx.Request) -> httpx.Response:
            service = parse_qs(request.content.decode())["svc"][0]
            if service == "token/login":
                return httpx.Response(200, json={"eid": "private-session"})
            if service == "core/search_items":
                return httpx.Response(200, json={"items": []})
            return httpx.Response(200, json={"error": 0})

        client = WialonClient(
            "https://gps.agmk.uz",
            "private-token",
            transport=httpx.MockTransport(handler),
        )
        self.assertEqual(await client.fetch_diagnostic_items(), [])

    async def test_login_errors_have_safe_messages(self):
        cases = (
            (4, None, "token yo‘q yoki noto‘g‘ri"),
            (7, "ACCESS_DENIED_BY_HOST_MASK", "host mask rad etdi"),
        )
        for code, reason, expected_message in cases:
            with self.subTest(code=code):
                payload = {"error": code}
                if reason:
                    payload["reason"] = reason

                def handler(_: httpx.Request) -> httpx.Response:
                    return httpx.Response(200, json=payload)

                client = WialonClient(
                    "https://gps.agmk.uz",
                    "private-token",
                    transport=httpx.MockTransport(handler),
                )
                with self.assertRaises(WialonClientError) as raised:
                    await client.fetch_diagnostic_items()
                self.assertIn(expected_message, raised.exception.status_message)
                self.assertNotIn("private-token", raised.exception.status_message)
                self.assertNotIn("ACCESS_DENIED_BY_HOST_MASK", raised.exception.status_message)

    async def test_network_and_timeout_failures_are_distinguished(self):
        cases = (
            (httpx.ReadTimeout("mock timeout"), "timeout"),
            (httpx.ConnectError("mock network failure"), "tarmoq xatosi"),
        )
        for failure, expected_status in cases:
            with self.subTest(expected_status=expected_status):
                attempts = 0

                def handler(_: httpx.Request) -> httpx.Response:
                    nonlocal attempts
                    attempts += 1
                    raise failure

                client = WialonClient(
                    "https://gps.agmk.uz",
                    "private-token",
                    transport=httpx.MockTransport(handler),
                )
                with patch(
                    "app.integrations.wialon_client.asyncio.sleep",
                    new=AsyncMock(),
                ):
                    with self.assertRaises(WialonClientError) as raised:
                        await client.fetch_diagnostic_items()
                self.assertEqual(attempts, 3)
                self.assertIn(expected_status, raised.exception.status_message)
                self.assertNotIn("private-token", raised.exception.status_message)

    async def test_probe_output_is_limited_to_first_twenty_units(self):
        from app import cli

        units = [{"id": index, "nm": f"Unit {index}"} for index in range(21)]
        units[0]["eid"] = "private-session-id"
        with (
            patch(
                "app.cli.settings",
                SimpleNamespace(
                    wialon_host="https://gps.agmk.uz",
                    wialon_token=SecretStr("private-token"),
                ),
            ),
            patch("app.cli.WialonClient") as client_type,
            patch("app.cli.engine", SimpleNamespace(dispose=AsyncMock())),
        ):
            client_type.return_value.fetch_diagnostic_items = AsyncMock(
                return_value=units
            )
            output = io.StringIO()
            with patch("sys.stdout", output):
                result = await cli._wialon_probe()

        report = json.loads(output.getvalue())
        self.assertEqual(result, 0)
        self.assertEqual(report["unit_count"], 21)
        self.assertEqual(report["shown_count"], 20)
        self.assertTrue(report["truncated"])
        self.assertEqual(len(report["units"]), 20)
        self.assertNotIn("private-token", output.getvalue())
        self.assertNotIn("private-session-id", output.getvalue())

    def test_field_names_for_sparse_item_do_not_invent_values(self):
        item = {"id": 5, "nm": "Sparse"}
        self.assertEqual(item_field_names(item), ["id", "nm"])
        from app.cli import _probe_unit

        report = _probe_unit(item)
        self.assertIsNone(report["mileage"]["raw"])
        self.assertIsNone(report["engine_hours"]["raw"])
        self.assertIsNone(report["speed"])
        self.assertIsNone(report["last_message_at_utc"])
        self.assertFalse(report["position_present"])

    async def test_search_parses_message_speed_and_odometer(self):
        requests: list[dict[str, str]] = []
        request_urls: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            request_urls.append(str(request.url))
            form = parse_qs(request.content.decode())
            requests.append({key: values[0] for key, values in form.items()})
            service = form["svc"][0]
            if service == "token/login":
                return httpx.Response(200, json={"eid": "session-id"})
            if service == "core/search_items":
                params = json.loads(form["params"][0])
                self.assertEqual(params["flags"], SEARCH_FLAGS)
                self.assertEqual(params["spec"]["itemsType"], "avl_unit")
                return httpx.Response(
                    200,
                    json={
                        "items": [
                            {
                                "id": 71,
                                "nm": "TЭМ 1234",
                                "lmsg": {
                                    "t": 1_782_000_000,
                                    "pos": {"s": 12.5},
                                },
                                "counters": {"mileage": {"act": 23456.7}},
                            }
                        ]
                    },
                )
            return httpx.Response(200, json={"error": 0})

        client = WialonClient(
            "https://gps.agmk.uz",
            "never-log-this-token",
            transport=httpx.MockTransport(handler),
        )
        units = await client.fetch_units()

        self.assertEqual(len(units), 1)
        self.assertEqual(units[0].unit_id, "71")
        self.assertEqual(units[0].name, "TЭМ 1234")
        self.assertEqual(units[0].speed, Decimal("12.5"))
        self.assertEqual(units[0].mileage, Decimal("23456.7"))
        self.assertIsNotNone(units[0].last_message_at)
        self.assertEqual(
            [request["svc"] for request in requests],
            ["token/login", "core/search_items", "core/logout"],
        )
        self.assertNotIn("never-log-this-token", " ".join(request_urls))
        self.assertEqual(urlparse(request_urls[0]).query, "")
        self.assertEqual(
            parse_qs(urlparse(request_urls[1]).query),
            {"sid": ["session-id"]},
        )
        self.assertEqual(
            parse_qs(urlparse(request_urls[2]).query),
            {"sid": ["session-id"]},
        )
        self.assertIn("never-log-this-token", requests[0]["params"])

    async def test_expired_session_reauthenticates_once(self):
        call_counts = {"login": 0, "search": 0}

        def handler(request: httpx.Request) -> httpx.Response:
            form = parse_qs(request.content.decode())
            service = form["svc"][0]
            if service == "token/login":
                call_counts["login"] += 1
                return httpx.Response(
                    200, json={"eid": f"session-{call_counts['login']}"}
                )
            if service == "core/search_items":
                call_counts["search"] += 1
                if call_counts["search"] == 1:
                    return httpx.Response(200, json={"error": 1})
                return httpx.Response(200, json={"items": []})
            return httpx.Response(200, json={"error": 0})

        client = WialonClient(
            "https://gps.agmk.uz",
            "test-token",
            transport=httpx.MockTransport(handler),
        )
        self.assertEqual(await client.fetch_units(), [])
        self.assertEqual(call_counts, {"login": 2, "search": 2})

    async def test_transient_timeout_retries_up_to_three_attempts(self):
        attempts = 0

        def handler(_: httpx.Request) -> httpx.Response:
            nonlocal attempts
            attempts += 1
            if attempts < 3:
                raise httpx.ReadTimeout("mock timeout")
            return httpx.Response(200, json={"eid": "session-id"})

        client = WialonClient("https://gps.agmk.uz", "test-token")
        with patch("app.integrations.wialon_client.asyncio.sleep", new=AsyncMock()):
            async with httpx.AsyncClient(
                base_url="https://gps.agmk.uz",
                transport=httpx.MockTransport(handler),
            ) as transport_client:
                response = await client._request(
                    transport_client, "token/login", {"token": "test-token"}
                )
        self.assertEqual(response, {"eid": "session-id"})
        self.assertEqual(attempts, 3)

    async def test_login_rejection_never_logs_token(self):
        token = "must-not-appear-in-logs"

        def handler(_: httpx.Request) -> httpx.Response:
            return httpx.Response(200, json={"error": 4})

        client = WialonClient(
            "https://gps.agmk.uz",
            token,
            transport=httpx.MockTransport(handler),
        )
        log_output = io.StringIO()
        handler = logging.StreamHandler(log_output)
        target_logger = logging.getLogger("app.integrations.wialon_client")
        target_logger.addHandler(handler)
        try:
            with self.assertRaises(WialonClientError):
                await client.fetch_units()
        finally:
            target_logger.removeHandler(handler)
            handler.close()
        self.assertNotIn(token, log_output.getvalue())

    def test_unit_without_required_fields_is_skipped(self):
        self.assertEqual(
            parse_units({"items": [{"id": 1}, {"nm": "missing id"}, None]}),
            [],
        )

    def test_empty_credentials_disable_pull_and_default_is_off(self):
        config = Settings(
            _env_file=None,
            postgres_db="unit-test",
            postgres_user="unit-test",
            postgres_password="local-only",
            jwt_secret="local-only-secret-with-at-least-32-bytes",
            cors_origins="http://localhost:3000",
            wialon_host="",
            wialon_token="",
            wialon_sync_enabled=True,
        )
        self.assertFalse(config.wialon_pull_enabled)
        self.assertEqual(config.wialon_sync_interval_minutes, 2)

    def test_online_window_rejects_reports_older_than_fifteen_minutes(self):
        now = datetime(2026, 10, 21, 10, 0, tzinfo=timezone.utc)
        self.assertTrue(
            wialon.is_wialon_unit_online(
                now - timedelta(minutes=15), now=now
            )
        )
        self.assertFalse(
            wialon.is_wialon_unit_online(
                now - timedelta(minutes=15, seconds=1), now=now
            )
        )
        self.assertFalse(wialon.is_wialon_unit_online(None, now=now))

    async def test_pull_sync_counts_matches_and_persists_safe_status(self):
        now = datetime.now(timezone.utc)
        units = [
            WialonUnit("1", "ТЭМ 1234", now, Decimal("8"), Decimal("100")),
            WialonUnit("2", "Unknown 7777", None, None, None),
        ]
        settings = SimpleNamespace(
            wialon_pull_enabled=True,
            wialon_host="https://gps.agmk.uz",
            wialon_token=SecretStr("test-token"),
        )
        with (
            patch("app.services.wialon.settings", settings),
            patch(
                "app.services.wialon.WialonClient"
            ) as client_type,
            patch(
                "app.services.wialon.assets_service.receive_wialon_update",
                new=AsyncMock(
                    side_effect=[
                        {"found": True, "name": "ТЭМ 1234"},
                        {"found": False},
                    ]
                ),
            ) as update_asset,
            patch(
                "app.services.wialon.ingest_wialon_reading",
                new=AsyncMock(
                    side_effect=[
                        SimpleNamespace(
                            accepted=True,
                            asset_id="asset-1",
                            mileage_verdict="baseline",
                        ),
                        SimpleNamespace(
                            accepted=True,
                            asset_id=None,
                            mileage_verdict=None,
                        ),
                    ]
                ),
            ) as ingest_reading,
            patch(
                "app.services.wialon.repository.save_sync_status",
                new=AsyncMock(),
            ) as save_status,
            patch(
                "app.services.wialon.units_repo.upsert_units",
                new=AsyncMock(),
            ) as upsert_units,
        ):
            client_type.return_value.fetch_units = AsyncMock(return_value=units)
            db = SimpleNamespace(
                commit=AsyncMock(),
                sync_session=SimpleNamespace(info={}),
            )
            result = await wialon.sync_wialon_assets(db)

        self.assertEqual(result.found, 1)
        self.assertEqual(result.updated, 1)
        self.assertEqual(result.not_found, 1)
        self.assertEqual(result.not_found_units, ["Unknown 7777"])
        self.assertTrue(update_asset.await_args_list[0].kwargs["online"])
        self.assertFalse(update_asset.await_args_list[1].kwargs["online"])
        self.assertIsNone(update_asset.await_args_list[0].kwargs["mileage"])
        self.assertEqual(ingest_reading.await_count, 2)
        self.assertTrue(ingest_reading.await_args_list[0].kwargs["source_time_verified"])
        self.assertFalse(ingest_reading.await_args_list[1].kwargs["source_time_verified"])
        self.assertNotIn("test-token", save_status.await_args.kwargs["status"])
        upsert_units.assert_awaited_once_with(db, units, synced_at=unittest.mock.ANY)
        self.assertEqual(db.commit.await_count, 2)

    async def test_login_failure_is_sanitized_and_recorded(self):
        settings = SimpleNamespace(
            wialon_pull_enabled=True,
            wialon_host="https://gps.agmk.uz",
            wialon_token=SecretStr("never-log-this-token"),
        )
        failed_client = SimpleNamespace(
            fetch_units=AsyncMock(
                side_effect=WialonClientError("authentication rejected")
            )
        )
        db = SimpleNamespace(
            rollback=AsyncMock(),
            sync_session=SimpleNamespace(info={}),
        )
        with (
            patch("app.services.wialon.settings", settings),
            patch("app.services.wialon.WialonClient", return_value=failed_client),
            patch(
                "app.services.wialon.repository.save_sync_status",
                new=AsyncMock(),
            ) as save_status,
        ):
            with self.assertRaises(HTTPException) as raised:
                await wialon.sync_wialon_assets(db)
        self.assertEqual(getattr(raised.exception, "status_code", None), 502)
        self.assertNotIn("never-log-this-token", save_status.await_args.kwargs["status"])

    def test_unsafe_legacy_status_is_not_returned(self):
        self.assertEqual(
            wialon._display_status("token=secret https://host/path?token=secret"),
            "previous status omitted because it is not a recognized safe status",
        )
        self.assertEqual(
            wialon._display_status(
                "Wialon: host mask rad etdi; administratorga murojaat qiling"
            ),
            "Wialon: host mask rad etdi; administratorga murojaat qiling",
        )

    async def test_periodic_loop_continues_after_failed_sync(self):
        class SessionContext:
            async def __aenter__(self):
                return object()

            async def __aexit__(self, *_):
                return None

        sleeps = AsyncMock(side_effect=[None, asyncio.CancelledError()])
        with (
            patch(
                "app.services.wialon.settings",
                SimpleNamespace(wialon_pull_enabled=True, wialon_sync_interval_minutes=1),
            ),
            patch(
                "app.services.wialon.SessionFactory",
                return_value=SessionContext(),
            ),
            patch(
                "app.services.wialon.sync_wialon_assets",
                new=AsyncMock(side_effect=HTTPException(status_code=502)),
            ) as sync,
            patch("app.services.wialon.asyncio.sleep", new=sleeps),
        ):
            with self.assertRaises(asyncio.CancelledError):
                await wialon.run_periodic_wialon_sync()
        self.assertEqual(sync.await_count, 2)


class WialonAssetMappingTests(unittest.IsolatedAsyncioTestCase):
    async def test_exact_wialon_id_match_is_used(self):
        asset = SimpleNamespace(id="asset-id", name="ТЭМ 1234")
        with (
            patch(
                "app.services.assets.asset_links_service.find_asset",
                new=AsyncMock(return_value=asset),
            ) as by_id,
        ):
            result = await assets.find_wialon_asset(
                object(), unit_id="w-123", unit_name="Different"
            )
        self.assertIs(result, asset)
        by_id.assert_awaited_once()

    async def test_name_and_number_never_create_an_implicit_asset_link(self):
        asset = SimpleNamespace(id="asset-id", name="ТЭМ 1234")
        with (
            patch(
                "app.services.assets.asset_links_service.find_asset",
                new=AsyncMock(return_value=None),
            ) as by_id,
            ):
            result = await assets.find_wialon_asset(
                object(), unit_id=None, unit_name=asset.name
            )
        self.assertIsNone(result)
        by_id.assert_not_awaited()

        with patch(
            "app.services.assets.asset_links_service.find_asset",
            new=AsyncMock(return_value=None),
        ) as by_id:
            result = await assets.find_wialon_asset(
                object(), unit_id="unlinked-id", unit_name=asset.name
            )
        self.assertIsNone(result)
        by_id.assert_awaited_once_with(unittest.mock.ANY, "wialon", "unlinked-id")

    async def test_wialon_odometer_is_never_projected_to_fixed_asset(self):
        asset = SimpleNamespace(
            id="asset-id",
            name="ТЭМ 1234",
            mileage=Decimal("1000"),
            wialon_speed=None,
            wialon_online=True,
            wialon_last_sync=None,
            updated_at=None,
        )
        with (
            patch(
                "app.services.assets.find_wialon_asset",
                new=AsyncMock(return_value=asset),
            ),
            patch(
                "app.services.assets._commit",
                new=AsyncMock(),
            ),
        ):
            result = await assets.receive_wialon_update(
                object(),
                unit_id="w-1",
                unit_name=asset.name,
                mileage=Decimal("0"),
                speed=Decimal("0"),
                online=False,
                allow_zero_mileage=True,
            )
        self.assertEqual(asset.mileage, Decimal("1000"))
        self.assertFalse(asset.wialon_online)
        self.assertEqual(asset.wialon_speed, Decimal("0"))
        self.assertEqual(result["wialon_online"], False)

    async def test_decreased_mileage_is_not_projected_to_fixed_asset(self):
        asset = SimpleNamespace(
            id="asset-id",
            name="Locomotive",
            mileage=Decimal("1000"),
            wialon_speed=None,
            wialon_online=True,
            wialon_last_sync=None,
            updated_at=None,
        )
        db = object()
        with (
            patch(
                "app.services.assets.find_wialon_asset",
                new=AsyncMock(return_value=asset),
            ),
            patch("app.services.assets._commit", new=AsyncMock()),
        ):
            await assets.receive_wialon_update(
                db,
                unit_id="w-1",
                unit_name="Locomotive",
                mileage=Decimal("900"),
                speed=None,
                online=True,
            )
        self.assertEqual(asset.mileage, Decimal("1000"))


class _NoopSavepoint:
    async def __aenter__(self):
        return None

    async def __aexit__(self, *_):
        return None


class LocomotiveMileageWriterTests(unittest.IsolatedAsyncioTestCase):
    def _asset(self, asset_type):
        return SimpleNamespace(
            id="asset-id",
            asset_type=asset_type,
            name="X",
            mileage=Decimal("1000"),
            wialon_speed=None,
            wialon_online=True,
            wialon_last_sync=None,
            updated_at=None,
        )

    async def _receive(self, asset, delta, locked=Decimal("1000")):
        with (
            patch(
                "app.services.assets.find_wialon_asset",
                new=AsyncMock(return_value=asset),
            ),
            patch("app.services.assets._commit", new=AsyncMock()),
            patch(
                "app.services.assets.maintenance_repository.lock_asset_mileage",
                new=AsyncMock(return_value=locked),
            ),
            patch(
                "app.services.assets.repository.add_mileage_history",
                new=AsyncMock(),
            ) as history,
            patch(
                "app.services.assets.maintenance_service.reconcile_asset_plans",
                new=AsyncMock(return_value=0),
            ),
        ):
            await assets.receive_wialon_update(
                SimpleNamespace(begin_nested=lambda: _NoopSavepoint()),
                unit_id="w-1",
                unit_name="X",
                mileage=None,
                speed=None,
                mileage_delta=delta,
            )
        return history

    async def test_accepted_delta_increases_locomotive_and_diesel_mileage(self):
        for asset_type in ("locomotive", "diesel"):
            asset = self._asset(asset_type)
            history = await self._receive(asset, Decimal("5"))
            self.assertEqual(asset.mileage, Decimal("1005"))
            history.assert_awaited_once_with(
                unittest.mock.ANY, "asset-id", Decimal("1005"), "wialon"
            )

    async def test_accepted_delta_reconciles_locomotive_plans_in_a_savepoint(self):
        asset = self._asset("locomotive")
        db = SimpleNamespace(begin_nested=lambda: _NoopSavepoint())
        with (
            patch(
                "app.services.assets.find_wialon_asset",
                new=AsyncMock(return_value=asset),
            ),
            patch("app.services.assets._commit", new=AsyncMock()),
            patch(
                "app.services.assets.maintenance_repository.lock_asset_mileage",
                new=AsyncMock(return_value=Decimal("1000")),
            ),
            patch("app.services.assets.repository.add_mileage_history", new=AsyncMock()),
            patch(
                "app.services.assets.maintenance_service.reconcile_asset_plans",
                new=AsyncMock(return_value=1),
            ) as reconcile,
        ):
            await assets.receive_wialon_update(
                db,
                unit_id="w",
                unit_name="X",
                mileage=None,
                speed=None,
                mileage_delta=Decimal("5"),
            )
        reconcile.assert_awaited_once_with(db, asset, Decimal("1005"))

    async def test_delta_never_changes_wagon_mileage(self):
        asset = self._asset("wagon")
        history = await self._receive(asset, Decimal("5"))
        self.assertEqual(asset.mileage, Decimal("1000"))
        history.assert_not_awaited()

    async def test_no_delta_means_no_write(self):
        asset = self._asset("locomotive")
        history = await self._receive(asset, None)
        self.assertEqual(asset.mileage, Decimal("1000"))
        history.assert_not_awaited()

    async def test_pull_sync_passes_gate_delta_not_absolute_odometer(self):
        unit = WialonUnit(
            "1", "T", datetime.now(timezone.utc), Decimal("8"), Decimal("999999")
        )
        with patch(
            "app.services.wialon.ingest_wialon_reading",
            new=AsyncMock(
                return_value=SimpleNamespace(
                    accepted=True,
                    asset_id="a",
                    mileage_verdict="accepted",
                    mileage_delta=Decimal("7"),
                )
            ),
        ):
            delta = await wialon._gated_mileage(
                object(), unit, now=datetime.now(timezone.utc), stats=__import__("collections").Counter()
            )
        self.assertEqual(delta, Decimal("7"))
