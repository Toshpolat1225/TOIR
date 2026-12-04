# TOIR — AI WORKLOG

Append-only. After every AI session add 3-5 lines. Do not read this file unless asked.

Format:
`YYYY-MM-DD | tool/model | task | changed files | tested? (command -> result) | next step`

2026-10-16 | Claude chat | created AGENTS.md, rewrote docs/HANDOFF.md, added DECISIONS.md and this log | docs only, no code | n/a | switch to local Ollama assistant (Continue); first test task must be tiny
2026-10-16 | Copilot SDK | P-T8 cleanup: removed obsolete client, route, SQL, and archive copies; standardized npm metadata | frontend, backend scripts, docs | validation pending | run tsc/build, Python syntax checks, and source scan
2026-10-16 | Copilot SDK | P-T8 validation | npm build + tsc passed after refreshing generated route types; Python syntax checks passed; source scan empty | PostgreSQL and browser NOT TESTED | next: implement P-T9 ML worker
2026-10-16 | Codex | Added API-based demo seed/remove script | backend/scripts/seed_demo.py, docs/HANDOFF.md, docs/AI_WORKLOG.md | Python AST syntax check only; script/API/server NOT TESTED | user review, then run against intended API if desired
2026-10-16 | Codex | Investigated Maintenance fetch and TMC 404; added read-only TMC list API and UI error states | backend TMC router/service/repository/schema, main.py, lib/api.ts, Maintenance/TMC pages, docs | tsc + Python syntax passed; build/API/CORS NOT TESTED | inspect browser request URL/CORS and deploy backend change
2026-10-16 | Codex | Started 3-locale localization: cookie/provider, Accept-Language, normalized business translations, localized response fields, admin editor, locale-aware report CSV | frontend, backend localization, 0006 migration, schema, localization inventory/docs | tsc --noEmit passed; build passed with 2 Hook warnings; Python AST syntax passed for 15 files | migration/API/UI E2E NOT TESTED
2026-10-16 | Codex | Added localization E2E and locale parsing unit tests; did not execute them | backend/scripts/e2e_localization.py, backend/tests/test_localization.py | NOT TESTED by instruction/workflow | finish remaining hardcoded strings and resource filters
2026-10-16 | Codex | Full localization remains incomplete: page text and some API sorting/filter/export/error paths still use Russian or canonical values | docs/LOCALIZATION_INVENTORY.md, docs/HANDOFF.md | Browser, migration, database, server NOT TESTED | continue remaining pages and authorized runtime verification
2026-10-16 | Codex | Extended translated data labels to dashboard summaries and analytics/report output; expanded E2E fallback checks | backend analytics/dashboard localization path, lib/api.ts, dashboard UI, E2E script | tsc --noEmit and build exit 0; Python AST syntax passed for 18 files | full page localization, migration, API E2E and browser remain NOT TESTED
2026-10-16 | Codex | Added manageable fixed-asset type/status catalogs and admin page | backend routers/services/repositories/schemas, migration 0007, postgres schema, lib/api.ts, OS/admin UI | Python AST syntax passed for 12 files; tsc exit 0; build exit 0 with 2 existing Hook warnings | migration, API E2E, browser and production behavior NOT TESTED
Status codes keep their existing meaning through an explicit behavior group; active catalog values are checked for new asset writes.
Used catalog entries return a conflict on delete and display their fixed-asset usage count.
Next: inspect/run the new API E2E and migration only against the intended test environment.
2026-10-18 | Codex | Mapped current organization schema, foreign keys, section CRUD and master scope for Stage 3 | docs/HANDOFF.md, docs/AI_WORKLOG.md | Repository/schema read only; no database connection or code test | Await approval of additive sections hierarchy plan
Existing section IDs feed users, employees, assets, work orders, TMC documents, maintenance logs, translations and readiness snapshots; live values were not inspected.
Proposed mapping preserves each old section ID and leaves existing parent IDs NULL; no parent is inferred from the static seed pairs.
Next: after approval, implement migration dry-run/mapping and backend hierarchy rules before updating consumers.
2026-10-18 | Codex | Organized work-order detail, added server-side filters and scoped TMC document lookup | work-orders/TMC backend layers, lib/api.ts, work-orders UI, e2e_workorders.py, docs | Python AST (7 files), tsc, build passed; build has 2 Hook warnings; E2E NOT TESTED | Run E2E on intended test API and verify detail flow in browser
Detail shows existing repair rows and planned quantities separately from linked warehouse-document quantities and prices.
No dedicated tasks, returned quantities, work-order audit trail, or TMC write API were present; no migration was added.
Server, database, API E2E and browser/theme/locales were not tested.
2026-10-18 | Codex | Added OS dashboard facet counts and interactive filters | backend assets layers, lib/api.ts, app/dashboard/os/page.tsx, backend/scripts/e2e_asset_dashboard.py, docs | Python AST (5 files) passed; tsc passed; build passed with 2 existing work-orders Hook warnings; API E2E not run | Run E2E against test API and review browser themes/mobile
Cards use persisted asset type/status/status behavior and current section IDs; asset active/inactive is not represented as an asset field.
Stats and list share query dimensions; master section scope is forced server-side.
No migration, server, database, browser, theme, mobile, or interaction test was run.
2026-10-18 | Codex | Added database-backed granular RBAC, protected admin role, and permission editor | backend/app permission model/service/router, migration 0008, lib/api.ts/auth-context.tsx, dashboard permission UI, e2e_permissions.py, docs | Python AST 88 files passed; tsc exit 0; build exit 0 with 2 React Hook warnings; E2E and migration NOT RUN | Review permission matrix and run migration/E2E only on intended test environment
2026-10-18 | Codex | Added user active/inactive controls and refresh-token revocation | User service/router/RBAC, Alembic 0009, admin users page, E2E script | Python AST 6 files, tsc and build passed; build had 2 existing Hook warnings | Migration, API and E2E NOT TESTED
2026-10-18 | Codex | Active-status permission and self/last-admin guards | backend/app/core/permissions.py, backend/app/services/users.py, backend/app/routers/users.py | Static source reviewed; runtime NOT TESTED | Verify against test API after migration
2026-10-18 | Codex | Added user-status E2E coverage and updated handoff/decision notes | backend/scripts/e2e_user_status.py, docs/HANDOFF.md, docs/DECISIONS.md | Script syntax checked; E2E NOT RUN | Apply Alembic 0009 and run E2E on intended test API
2026-10-18 | Codex | Added work-order opening mileage to reports and CSV, with mileage filters | backend/app work-order, analytics, asset layers; lib/api.ts; reports page; e2e_workorders.py | Python AST, tsc and build passed; build had 2 React Hook warnings; E2E NOT RUN | Run E2E on intended test API and review report in browser
Snapshot uses existing mileage_at_creation; historical NULLs are not backfilled, and no migration was needed.
Server derives snapshot on create, locks asset row, and rejects later asset reassignment; unknown default zero remains NULL without history evidence.
Production server/database, API, E2E, CSV runtime and browser behavior are NOT TESTED; source and exact sample timestamp are unavailable in schema.
2026-10-18 | Codex | Added server-side filters for employee, user, work-type and TMC lists; paged employee/user/TMC views and debounced searches | backend references/users/TMC layers, lib/api.ts, list pages, E2E scripts, docs | AST 12 files, tsc exit 0, build exit 0 with 2 React Hook warnings; E2E NOT RUN | Run E2E against intended test API and review browser/mobile filters
Existing OS/work-order/report/nomenclature filters were audited; common indexes exist, but substring search index plans were not evaluated.
No schema or migration changed; URL filter persistence and several reference-list search controls remain for follow-up.

2026-10-18 | Codex | Independent acceptance audit of stages 1–10; excluded generated Next type file from standalone lint | .eslintignore, docs/HANDOFF.md, docs/AI_WORKLOG.md | tsc, lint, build and Python AST 116 files exit 0; two Hook warnings remain; backend tests/API/DB/E2E/browser NOT TESTED | Resolve master maintenance scope, admin demotion, dashboard readiness/ID mapping, and TMC API contract before acceptance

2026-10-18 | Codex | Stage 10 static integration/security audit; no application code changed | docs/HANDOFF.md, docs/AI_WORKLOG.md | tsc and build exit 0; lint exit 1; Python AST 116 files passed; API/DB/E2E/browser NOT TESTED | Fix audited maintenance master-scope and admin-role-demotion risks, then verify on authorized test API
2026-10-19 | Codex | Enforced master section scope in maintenance schedule/plans and protected admin role from demotion | backend/app/routers/maintenance.py, backend/app/services/maintenance.py, backend/app/repositories/maintenance.py, backend/app/services/work_orders.py, backend/app/services/users.py | Python AST syntax check passed for 6 files; mock tests/API/DB/E2E NOT TESTED | Have the user run mock regression tests locally and API E2E only against the intended test API
Master scope is derived from authenticated User.section_id and applied to schedule assets, orders, plans, plan updates, and linked work-order checks.
Admin demotion is blocked even with multiple admins; the last-active-admin and self-deactivation guards remain.
No schema or migration change was made.
2026-10-19 | Codex | Excluded cancelled work orders from monthly readiness and changed dashboard asset matching to IDs | backend dashboard/analytics repository, dashboard schema, lib/api.ts, app/dashboard/page.tsx, backend/tests/test_dashboard_regressions.py | Python AST 6 files passed; tsc exit 0; build exit 0 with 2 existing work-orders Hook warnings; backend tests/API/E2E NOT TESTED | Run mock dashboard regressions in a safe local test setup and verify API/UI behavior
Monthly trend keeps its existing historical closed_at logic for non-cancelled statuses; daily readiness snapshots were not edited.
Dashboard order responses now carry fixed_asset_id end-to-end, preventing duplicate display names from merging assets.
2026-10-19 | Codex | Aligned TMC document client with read-only UI/API and added contract coverage | lib/api.ts, backend/app/repositories/tmc_documents.py, backend/tests/test_tmc_documents_contract.py, docs/HANDOFF.md, docs/AI_WORKLOG.md | Python AST 6 files passed; tsc exit 0; build exit 0 with 2 existing work-orders Hook warnings; tests/API/E2E NOT TESTED | Run TMC contract tests in a safe local setup
Only TMC document list/read/print is used by UI; work-order material edits use work-order endpoints and nomenclature edits use inventory endpoints.
Removed unsupported TMC document create/update/delete client methods; no API, permission, migration, or schema was added.
Fixed missing SQLAlchemy exists import in the TMC repository search query.
2026-10-19 | Qoder | Read-only full system study and analysis: docs, repo structure, schema table list, router/model/service listings, frontend pages, git state | docs/HANDOFF.md, docs/AI_WORKLOG.md | No app code changed; `git status` clean, main in sync with origin/main at 8090d7e; no tests/builds executed | Next: user runs pending mock regression tests and E2E scripts only against the intended test API
2026-10-19 | Qoder | Full 6-section audit (secrets, auth, backend/DB, frontend, deploy, tests) via 4 parallel read-only agents + direct git/ignore checks; report written | docs/AUDIT_2026-10-19.md, docs/HANDOFF.md, docs/AI_WORKLOG.md | Static only; no code/tests/builds; tunnel /health responded ok; git history clean of secrets | P0: apply 0006-0009 before deploy, run 48 unit tests + e2e, sync schema.sql with 0008; P1: .gitignore backups/, dashboard errors, deploy.sh missing
2026-10-20 | Qoder | Added resumable API history generator and SQL date correction for full-scale visual testing | backend/scripts/seed_history.py, backend/scripts/sql/fix_history_dates.sql, docs/HANDOFF.md, docs/AI_WORKLOG.md | py_compile passed; offline plan test 9 assets/923 orders passed; API, database, SQL and browser NOT TESTED | User runs the generator through the tunnel, then the SQL date fix, then browser verification
Plan determinism uses separate content/date/status RNGs, so resuming after a day shift keeps descriptions and repairs stable.
The generator posts monthly mileage before order blocks so mileage_at_creation varies; completed orders still trigger the existing ML background analysis.
Full scale is about 118k orders and roughly 280k API calls; the smoke run is 4 assets and about 400 orders.
2026-10-21 | Copilot SDK | Implemented dynamic multi-level organization hierarchy using the existing `sections` table and stable IDs
Changed: `backend/app/`, `backend/alembic/versions/0007_section_hierarchy.py`, new `0008_safe_section_hierarchy.py`, `backend/scripts/`, hierarchy UI/API, `postgres/schema.sql`, and related docs/tests
Verified: Python syntax check passed; `npx tsc --noEmit` and `npm run build` passed (2 existing Hook warnings); `git diff --check` passed
NOT TESTED: backend unit/E2E tests, SQL preflight, Alembic migration, database behavior, browser, or server update; local FastAPI dependency missing
Next: run read-only hierarchy preflight on a non-production DB copy, then test migration and E2E there
2026-10-21 | Copilot SDK | Audited hierarchy diff and corrected search-tree filtering, master GET scope, Russian translation sync, and migration head graph
Added `0010_merge_section_hierarchy.py`; expanded hierarchy unit/E2E checks for translation CRUD, denied master writes, and archived historical FK retention; added duplicate-name rollback preflight
Verified: AST migration graph has one head and no missing parents; dry-run SQL contains no writes/DDL; `py_compile` and `git diff --check` passed
Backend unit test discovery FAIL (test not imported): `ModuleNotFoundError: fastapi`; PostgreSQL/Alembic runtime, E2E, server, and database NOT TESTED
Next: finish sequential frontend build/type validation; then run tests and migration checks only in an isolated test environment
2026-10-21 | Copilot SDK | Fixed duplicate-name ID assumptions in hierarchy consumers; clarified migration rollback risk.
Changed: backend CLI/analytics/tests, dashboard/layout/reports/TMC/OS, section context/hooks, DECISIONS, HANDOFF.
Verified: Python syntax, `git diff --check`, `npx tsc --noEmit`, and `npm run build` passed; build has 2 existing work-orders Hook warnings.
NOT TESTED: unit tests blocked by missing FastAPI; DB, migration, E2E, browser, and server. Next: test in an approved isolated environment without production access.
2026-10-21 | Copilot SDK | Diagnosed why hierarchy code is not proven visible in the browser; no deploy or DB connection.
Evidence: worktree changes are uncommitted; local built API URL is localhost:8010; production Compose uses DOMAIN URL; API/tree route wiring and one-head Alembic graph are statically confirmed.
NOT RUN: shared browser, live frontend/backend process, DB schema/data, live API/tree response, migration, and production server. No service was restarted.
Next: review/publish the changes, test migration and CRUD on an isolated DB copy, then deploy only with explicit user-controlled authorization.
2026-10-21 | Copilot SDK | Fixed SQLAlchemy JSONB typing causing translation-list 500.
Changed: backend/app/repositories/localization.py.
PASS: py_compile; PostgreSQL dialect SQL compile for all 7 translation entity types; source confirmed existing PUT/DELETE routes.
NOT RUN: database execution, authenticated API/browser test, migration, production. Next: verify on an authorized isolated PostgreSQL/API.
2026-10-21 | Copilot SDK | Isolated hierarchy verification; production not contacted.
Changed: backend ML next-point forecast and two backend unit-test harness fixes; HANDOFF verification notes.
PASS: isolated venv, 61 backend unit tests, tsc, isolated frontend build, offline Alembic SQL + PostgreSQL grammar parsing.
NOT RUN: PostgreSQL execution/schema/FKs, API E2E, browser, production deploy. Next: test against a confirmed disposable PostgreSQL database.
2026-10-21 | Copilot SDK | Implemented Wialon pull synchronization without server or database access.
Changed: backend Wialon client/config/service/repository/router/schema/tests, asset update helper, main lifespan, Compose env, requirements, `.env.example`, HANDOFF.
PASS: py_compile for changed backend files; isolated Wialon unittest suite (16 tests); `git diff --check`.
NOT RUN: PostgreSQL/migration, real Wialon API/account, API E2E, Docker, browser, server/deploy. Next: verify against an approved disposable DB and test API.
2026-10-22 | Copilot SDK | Completed W1 diagnostics and safe Wialon error reporting.
Changed: `backend/app/cli.py`, Wialon client/status service, mock tests, HANDOFF.
PASS: py_compile, 25 isolated MockTransport/unit tests, `git diff --check`; flags checked against official unit format docs.
NOT RUN: live Wialon probe, DB, E2E, Docker, browser, server/deploy. Next: wait for approval before W2.
2026-11-02 | Copilot SDK | Integrated Wialon delta/baseline quality-gate persistence and migration.
Changed: counter repository/models, Alembic revision, Wialon quality/bootstrap tests, `.gitignore`, HANDOFF.
PASS: Python 3.14 syntax check and `git diff --check`; `mileage=None` guard confirmed by source.
NOT RUN: Python 3.12 unit tests (runtime unavailable), SQLAlchemy/Alembic runtime, PostgreSQL, Wialon, E2E, server/deploy.
Next: run only the two requested unit test modules under Python 3.12, then validate on a disposable DB.
2026-11-02 | Copilot SDK | Made Wialon bootstrap scripts accessible in the backend image.
Changed: `backend/Dockerfile`, bootstrap CSV output path, HANDOFF.
Verified by source inspection: Compose Wialon env names match Settings; empty host/token normalize to None; copied script files are readable by appuser.
NOT TESTED: Docker build/container, bootstrap execution, CSV copying; no terminal commands or `.env` access.
Next: run the bootstrap dry-run in the user's container and copy the printed `/tmp` CSV path.
2026-11-02 | Copilot SDK | Added a dry-run-first importer for creating new assets from Wialon units.
Changed: new import service/script/test; updated Wialon pull test mock; HANDOFF.
PASS: backend Python 3.12.10 pytest for the new import test and all Wialon suites: 41 passed.
NOT RUN: live Wialon/API, DB/apply transaction, dry-run CSV, Docker or server; no `.env` access.
Next: review dry-run CSV and skipped/suspect rows before explicitly choosing `--apply`.
2026-11-02 | Copilot SDK | Implemented backend maintenance planning T5.
Changed: pure planner, settings/Compose, maintenance repo/service/router/schema, asset mileage path, CLI seed, targeted tests, HANDOFF.
PASS: backend Python 3.12.10 pytest for maintenance planning and all Wialon suites: 51 passed.
NOT RUN: PostgreSQL, interval seed execution, API/E2E, Docker, Wialon or server; security-scope test not run.
Next: verify API authorization and persistence in an approved disposable database.
2026-11-02 | Copilot SDK | Added idempotent `recalculate-plans` CLI with per-asset savepoints and accurate insert counts.
Changed: backend/app/cli.py, maintenance repository/service, maintenance tests, HANDOFF.
PASS: backend/.venv Python 3.12 pytest for recalculation and maintenance suites: 25 passed.
NOT RUN: PostgreSQL/CLI DB execution, Docker, or server; no `.env` access or commit.
Next: inspect results/logs when run against the approved database.
2026-11-02 | Copilot SDK | Connected maintenance dashboard filters and plan status changes to FastAPI; localized key page text.
Changed: app/dashboard/maintenance/page.tsx, lib/api.ts, lib/i18n.tsx, docs/HANDOFF.md, docs/AI_WORKLOG.md.
Attempted: npm run lint and npx tsc --noEmit; PowerShell blocked scripts; npm.cmd lacked ESLint and local TypeScript was unavailable.
NOT TESTED: frontend lint/typecheck, browser, API runtime; no frontend test files found; no `.env` access or commit.
Next: rerun lint/tsc with existing frontend dependencies available; verify dashboard in browser.
2026-11-02 | Copilot SDK | Fixed maintenance schedule TypeScript contract.
Changed: lib/api.ts adds nullable urgency matching backend MaintenanceScheduleItem; HANDOFF updated.
Verified by schema inspection: urgency, asset_id, plan_id, interval_id and work_type_id are defined in backend schema.
NOT TESTED: lint/tsc/build (terminal prohibited); backend, `.env`, and commit untouched.
Next: rerun `tsc --noEmit` when terminal use is permitted.
2026-11-02 | Copilot SDK | Reduced dashboard flicker from realtime asset/work-order event bursts.
Changed: app/dashboard/page.tsx coalesces events and avoids full-page loading during background refresh; HANDOFF updated.
Attempted: npm lint and TypeScript check; both unavailable because local eslint/typescript dependencies are missing.
NOT TESTED: browser behavior and production realtime rate; no dependencies installed, `.env` untouched, no commit.
Next: run lint/tsc with frontend dependencies available and verify a realtime event burst in browser.
2026-11-02 | Copilot SDK | Traced persistent flicker report to an outdated frontend bundle.
Evidence: user's console shows the old callback/log text; exact text is absent from current TS/JS source; HANDOFF updated.
No application code changed; production/browser was not accessed and frontend service was not rebuilt.
Next: deploy current frontend source, rebuild only TOIR frontend, hard-refresh, and check console again.
2026-11-02 | Copilot SDK | Separated Wialon snapshots from fixed assets; added unit APIs and unified view.
Changed: Wialon model/migration/repository/services/schemas/routes, unified asset query, link rebaseline, tests, DECISIONS, PROD_RUNBOOK, HANDOFF.
Tested: backend/.venv Python 3.12 pytest for Wialon and maintenance -> 72 passed, 17 subtests passed.
NOT TESTED: PostgreSQL migration, API E2E, Wialon service, Docker, browser, server; no `.env` access or commit.
Next: apply 0012 and exercise endpoints against a disposable PostgreSQL test database.
2026-11-02 | Copilot SDK | Added Wialon unit/unified-view API E2E coverage.
Changed: backend/scripts/e2e_wialon_units.py, docs/HANDOFF.md, docs/AI_WORKLOG.md.
Checked: Pylance syntax and diagnostics for the script -> no errors or diagnostics; pytest was not rerun because no test code changed.
NOT TESTED: API E2E, migration, PostgreSQL, Docker, browser, server.
Next: apply 0012 on a disposable DB, sync at least one unit, then run the E2E script.
2026-11-02 | Copilot SDK | Connected OS dashboard to unified assets and added Wialon unit page.
Changed: lib/api.ts, app/dashboard/os/page.tsx, app/dashboard/os/wialon/page.tsx, app/dashboard/layout.tsx, docs/HANDOFF.md, docs/AI_WORKLOG.md.
Checked: VS Code Problems -> no errors in changed TS/TSX; OS source scan -> no Supabase calls.
NOT TESTED: tsc/build blocked by missing local TypeScript/Next dependencies; browser/API behavior not tested; no packages installed.
Next: provide existing frontend dependencies, run allowed tsc/build, then browser-check with test API.
2026-11-04 | Copilot SDK | Added GTK as a separate read-only source with guarded snapshot sync and APIs.
Changed: backend GTK integration/model/migration/repository/service/schema/router/tests/scripts, config, permissions, main.py, docker-compose.yml, .gitignore, HANDOFF, DECISIONS.
Tested: backend/.venv pytest for GTK and existing Wialon tests -> 62 passed (pytest-asyncio deprecation warning).
NOT TESTED: live GTK network, migration/PostgreSQL, API E2E, Docker, server; no secrets inspected and no commit.
Next: apply 0013 to a disposable database, configure GTK, sync once, then run the GTK API E2E script.
2026-11-04 | Copilot SDK | Added human-confirmed GTK links and suggestion-only matching for fixed assets.
Changed: fixed-asset model/schema/service, Alembic 0014, GTK matching/repository/service/router, focused tests, GTK link E2E script, HANDOFF, DECISIONS.
Tested: backend/.venv pytest for GTK matching, links, unified assets, and existing GTK/Wialon tests -> 74 passed; Pylance syntax checks passed (pytest-asyncio deprecation warning).
NOT TESTED: Alembic/PostgreSQL, API E2E, Docker, browser, server, or live GTK; no secrets or GTK raw files inspected; no commit.
Next: apply 0014 to a disposable database and run e2e_gtk_links.py against the intended test API.
2026-11-04 | Copilot SDK | Added GTK locomotive mileage attribution to eligible linked wagons.
Changed: pure attribution service, GTK checkpoint/log models and repository/service/routes, fixed-asset GTK detail route, Alembic 0015, mileage source schema, tests, HANDOFF, DECISIONS.
Tested: backend/.venv pytest for GTK mileage, GTK, unified assets, and Wialon -> 83 passed; Pylance syntax checks passed.
NOT TESTED: Alembic/PostgreSQL, API E2E, Docker, browser, server, and live GTK; `.env`/GTK raw files not opened; Wialon implementation unchanged; no commit.
Next: apply migrations through 0015 to a disposable database and verify attribution and read endpoints with test data.
2026-11-04 | Copilot SDK | Added GTK data page and GTK detail block in fixed-asset modal | app/dashboard/os/gtk/page.tsx, app/dashboard/layout.tsx, app/dashboard/os/page.tsx, lib/api.ts, docs/HANDOFF.md
Tested: NOT TESTED; `npx.cmd tsc --noEmit` could not find TypeScript and `npm.cmd run build` could not find Next.js. The first `npx` attempt was blocked by PowerShell policy.
NOT TESTED: browser, live GTK/API, database migrations, or server; `.env.local` untouched; no Supabase calls or commit.
Next: restore the declared frontend dependencies in the local environment, then rerun the two required checks.
2026-11-04 | Copilot SDK | Offline G1-G4 GTK consistency review and corrections | GTK config/sync/models/API, migrations 0013/0016, postgres/schema.sql, GTK frontend/API types, backend/tests/test_gtk.py, HANDOFF
Tested: backend/.venv pytest for GTK, matching, attribution, unified assets, and Wialon -> 90 passed, 17 subtests passed; existing pytest-asyncio deprecation warning.
NOT TESTED: PostgreSQL migration execution/rollback, frontend tsc/build/browser, API E2E, live GTK, Docker, or server; `.env*` and GTK raw files not opened; no commit.
Next: apply migrations through 0016 to a disposable PostgreSQL database and verify upgrade/downgrade.
2026-11-04 | Copilot SDK | G6 GTK residual cleanup | OS realtime handler, useRealtime, Docker ignore files, tests, DECISIONS/HANDOFF | backend/.venv pytest -> 94 passed | frontend build and database/Docker/browser checks remain
Realtime listeners now keep the newest handler without channel churn; OS row notifications are coalesced before stats/unified refresh.
Added GTK text-hygiene, 0012–0016 offline migration-render, and Docker-ignore regression tests; Alembic logging is isolated during SQL rendering.
No commit; next verify TypeScript/build and browser request volume, then rehearse migrations on disposable PostgreSQL.
2026-11-04 | Copilot SDK | P1 canonical external asset links | migration 0017, asset link model/service/repository/API, Wialon/GTK integration, tests, postgres schema, HANDOFF/DECISIONS | backend/.venv pytest -> 102 passed; git diff --check clean
Old Wialon/GTK references were mapped to fixed_assets mirror columns and the updated runtime lookups now use active asset_source_links.
Legacy columns remain in place and are dual-written as compatibility mirrors; no existing migration was edited.
NOT TESTED: PostgreSQL migration/rollback, API E2E, full suite, real concurrency, production or deployment; no commit.
Next: rehearse migration 0017 and link-history API on a disposable PostgreSQL test database.
2026-11-04 | Copilot SDK | P2 fixed-asset passport | migration 0018, passport model/service/report, API types, E2E payloads, tests, postgres schema, docs | backend/.venv targeted pytest -> 102 passed
Preserved existing fixed-asset fields; added normalized model/number, conditional indexes, data report, and exact-name section matching.
Updated GTK/Wialon creation paths and E2E fixtures for required passport values; no migration execution or API E2E was run.
NOT TESTED: PostgreSQL backfill/upgrade/downgrade, frontend build/typecheck, browser, production, or deployment; no commit.
Next: rehearse 0018 on disposable PostgreSQL and run the fixed-asset/passport API E2E checks.
2026-11-04 | Copilot SDK | P3 source-to-passport field policy | policy, migration 0019, field-change model/service/API, GTK sync hook, tests, E2E, postgres schema, docs | backend/.venv targeted pytest -> 128 passed
Added auto-fill/suggestion/conflict/manual journal behavior, guarded accept/reject, paginated API, and migration-seeded admin/operator permission.
GTK passport proposals run in their own transaction and use only active canonical links; Wialon telemetry code was not changed.
NOT TESTED: PostgreSQL migration, GTK network sync, API E2E, frontend, production/deploy; no commit. E2E script requires disposable API with GTK configured.
Next: rehearse 0019 upgrade/downgrade and run asset-conflict E2E on disposable PostgreSQL/API.
2026-11-04 | Copilot SDK | P4 shared source-matching foundation | shared matcher, GTK compatibility, Wialon suggestions, GTK adapter, unmatched API, tests, E2E, integration contract, HANDOFF | backend/.venv pytest -> 134 passed
Matching normalization and levels now live in one source-neutral service; GTK and Wialon call it while preserving existing helper exports.
Added `/asset-links/unmatched` for GTK/Wialon mirrors without active source links, plus protocol/adapter tests and Uzbek onboarding documentation.
NOT TESTED: API E2E, live mirror query, source connections, frontend, production/deploy; no migrations or new external integrations added, no commit.
Next: run `e2e_asset_unmatched.py` against the intended test API.
2026-11-04 | Copilot SDK | P5 passport/source/conflicts UI and supporting APIs | OS modal, conflicts page, sidebar, API types, model/link schemas-router-service-repository, E2E script, HANDOFF | `npm.cmd run build` -> Next.js missing; `npx.cmd tsc --noEmit` -> TypeScript missing; NOT TESTED
Added editable passport fields with model selection and section-change confirmation; added active/history source links with manual link/unlink controls for Wialon, GTK, Весовой and 1С.
Added pending conflicts review page with confirm-before-accept/reject and admin/operator navigation; new API types leave existing `FixedAsset` and operational fields intact.
NOT TESTED: build/tsc executables unavailable, backend pytest/API/database/browser/production/deploy; no `.env.local` access and no commit.
Next: restore frontend dependencies in the approved workflow, rerun build and tsc, then verify the UI against the authorized API.
2026-11-04 | Copilot SDK | P6 offline audit continuation and bulk org-unit assignment | backend assets API/service/schema/repository, tests, E2E, docs | `.venv` pytest -> focused 18 passed; related suites 152 passed
Added atomic, audited bulk `org_unit_id` assignment; final migration-graph and PATCH checks passed. Existing source-link race-to-409 behavior was retained.
NOT TESTED: PostgreSQL migration/rehearsal, API E2E, browser, production/deploy; frontend build and tsc executables unavailable. No migrations/schema.sql changed and no commit.
Next: restore frontend dependencies, run build/tsc, then verify E2E and migration behavior on disposable test systems.
2026-11-04 | Copilot SDK | P7 permission reconciliation, bulk org-unit UI, inventory CSV import | migration 0020, assets API/schema/service/repository, unified API, OS UI, tests, E2E, docs | backend pytest -> 163 passed
0020 idempotently sets the expected role grants; added preview-only CSV/JSON validation and atomic, audited apply, plus bulk section selection and server filtering.
NOT TESTED: frontend build/tsc (Next.js/TypeScript unavailable), migration execution, live grants, E2E, browser, production/deploy. No .env/CSV opened; no commit or Supabase call.
Next: restore frontend tools, then validate migration and API scripts on a disposable environment.
2026-11-05 | Copilot SDK | P8 fixed-asset API client and passport save audit | lib/api.ts, OS page, app layout, P8 tests, HANDOFF | backend pytest -> 171 passed; build/tsc unavailable
Moved import methods from `gtk` to `fixedAssets`; preserved `org_unit_id` in legacy PATCH payload/state refresh and localized CRUD errors; removed Vercel Analytics mount.
NOT TESTED: Next.js build and tsc executables missing; API/database, browser, production/deploy. No migrations, package dependencies, CSV, env files, commit, or Supabase changed.
Next: restore frontend dependencies, run build/tsc, then verify CRUD against a disposable API/database.
2026-11-05 | Copilot SDK | Replaced reversible passport import with confirmed whole-register replacement; corrected type mapping and create-modal type selector.
Changed backend import/migration/schema/tests, API and OS UI, HANDOFF, DECISIONS, and AI_WORKLOG.
Verified: related pytest 178 passed, 17 subtests; `npx.cmd tsc --noEmit` exit 0; `npm.cmd run build` exit 0 with 3 Hook warnings.
NOT TESTED: source JSON counts/content, database counts/import, migration execution, API/browser, production/deploy; no commit.
Next: verify preview and apply only on an authorized disposable database.
2026-11-05 | Copilot SDK | Read and validated the full JSON register; guarded replacement against deleting referenced module records.
Read assets_list.json: 1,075 rows; parser accepts all rows after the user-approved 0022 duplicate-number migration. Added FK blocker checks, root-only deletion, and duplicate-before-delete test.
Full-file parser probe: 1 passed (1,075 accepted, 0 blocked; temporary probe removed). Related suites: 183 passed; `npx.cmd tsc --noEmit` and `npm.cmd run build` exited 0 (3 existing Hook warnings).
NOT TESTED: disposable PostgreSQL migration/import, database before/after counts, actual FK rows, API/browser, production/deploy; source file unmodified; no commit.
Next: apply and verify the migration/import only in an authorized disposable PostgreSQL database; do not run production import before exact database counts are verified.
2026-11-06 | Copilot SDK | P9 canonicalized fixed-asset schema and removed legacy columns at head.
Changed: revisions 0023-0024, asset ORM/repositories/services/schemas, `postgres/schema.sql`, drift tests, DEPLOY, DECISIONS, HANDOFF.
Tested: backend `.venv` requested asset/GTK/Wialon/unified/attribution plus drift suites -> 187 passed, 17 subtests passed.
NOT TESTED: PostgreSQL migration/view execution, live dump comparison, API E2E, frontend, browser, server/deployment; no secrets opened, no commit.
Next: apply migrations and compare schema only on a user-controlled disposable PostgreSQL copy.
2026-11-09 | Copilot SDK | Simplified frontend/backend localization to Russian only | app, lib, backend localization/API schemas/tests, postgres/schema.sql, migration 0025, localization docs | build, tsc, lint, Python syntax (17 files), diff check -> passed; 3 Hook warnings
Removed locale-switching UI and translation calls, retained Russian labels/API names, and added a forward migration to delete non-Russian translation rows. Preserved the pre-existing docker-compose.yml change.
NOT TESTED: migration execution, backend tests, API E2E, browser, production/deploy. No database or server was accessed.
Next: verify the migration and localization E2E on an authorized disposable database; never run it on production without explicit user action.
2026-11-09 | Copilot SDK | Moved fixed-assets register into directories | dashboard layout, directories index, fixed-assets page/loading, dashboard links, OS route redirects, HANDOFF | build, tsc, focused ESLint, diff check -> passed; 3 existing Hook warnings
Moved the page to `/dashboard/directories/assets`, added the Russian directory card gated by `assets.view`, and removed the separate sidebar entry and old page route.
NOT TESTED: browser navigation and permissions, backend/API, production/deploy.
Next: verify visible navigation for permitted and restricted roles in a browser.
2026-11-09 | Copilot SDK | Moved ОС catalogs into directories | dashboard layout, directories index, catalog page route, HANDOFF | build, tsc, focused ESLint, route search, diff check -> passed; 3 existing Hook warnings
Moved the catalog page to `/dashboard/directories/asset-catalogs`, added a permission-gated `Справочники ОС` directory card, and removed the separate sidebar entry and old route.
NOT TESTED: browser route and permissions, backend/API, production/deploy.
Next: verify the route and card with allowed and restricted users in a browser.
2026-11-09 | Copilot SDK | Moved permissions under users | dashboard layout, users page, permissions page route, HANDOFF | build, tsc, focused ESLint, route search, diff check -> passed; 3 existing Hook warnings
Moved role permissions to `/dashboard/admin/users/permissions`, added a link on the users page, removed the separate sidebar entry, and added a return link.
NOT TESTED: browser route and admin access, backend/API, production/deploy.
Next: verify the route and role restriction in a browser.
2026-11-09 | Copilot SDK | Moved data conflicts into directories | dashboard layout, directories index, conflicts page route, HANDOFF | build, tsc, focused ESLint, route search, diff check -> passed; 2 existing Hook warnings
Moved conflicts to `/dashboard/directories/conflicts`, added a card gated by `asset_conflicts.manage`, and removed the separate sidebar entry and old route.
NOT TESTED: browser route and permissions, backend/API, production/deploy.
Next: verify the route and access rules in a browser.
2026-11-09 | Copilot SDK | Restyled asset filters and section hierarchy | directories/assets/page.tsx, HANDOFF | build, tsc, focused ESLint, diff check -> passed; 2 existing Hook warnings
Redesigned filters as animated icon capsules with counts and a total header; replaced the section selector with nested buttons sourced from `/sections/tree`.
NOT TESTED: browser rendering, API filtering, live waiting-for-parts status.
Next: verify the filters and hierarchy in a browser against an authorized API.
2026-11-09 | Copilot SDK | Removed duplicate profile from header | dashboard/layout.tsx, HANDOFF | focused ESLint, build, tsc, diff check -> passed; 2 existing Hook warnings
Removed only the top-right role badge and initial avatar; kept the theme switcher and sidebar profile block.
NOT TESTED: browser desktop/mobile layout.
Next: verify header spacing and sidebar profile in a browser at desktop and mobile widths.
2026-11-09 | Copilot SDK | Added searchable Wialon/GTK source picker for fixed assets | directories/assets/page.tsx, source-asset-picker-dialog.tsx, HANDOFF | tsc, build, diff check -> passed; 2 existing work-orders Hook warnings
Picker uses authenticated APIs, paginated search, separate GTK locomotive/carriage lists, and the existing fixed-asset link API; placeholders remain disabled.
NOT TESTED: browser UI, live Wialon/GTK responses, and link/unlink API behavior.
Next: verify search, paging, binding, and placeholder controls in a browser with an authorized account.
2026-11-10 | Copilot SDK | Implemented controlled P0.3 opening, GTK/Wialon inputs, calculation guards, and mileage-source separation | backend mileage/GTK/Wialon, assets UI, maintenance/work-orders/ML, E2E and seed scripts, HANDOFF | frontend build + tsc, Python syntax + diff check passed; earlier backend selection: 117 passed, 4 subtests, not rerun after final refinements
NOT TESTED: PostgreSQL migration/integration, E2E, browser behavior, and production; ledger publish/projection remains unimplemented pending policy.
Next: resolve UNKNOWN/PENDING mileage policies, then implement the idempotent ledger publisher and confirmed projection pipeline.
2026-11-11 | Copilot SDK | Added exact-inventory GTK proposals for carriages and locomotives | GTK service/repository/schema, GTK page/API type, tests, e2e_gtk_links.py, HANDOFF | tsc, lint, build, Python syntax, diff check passed; two existing Hook warnings
Both GTK kinds now require a unique exact inventory match; confirmation rechecks locked source/asset state and rejects stale or conflicting links without replacement.
NOT TESTED: backend pytest, API E2E, PostgreSQL race behavior, browser, production, and deployment.
Next: run the GTK link E2E only against a disposable test API/database, then verify both tabs in a browser.
2026-11-11 | Copilot SDK | P0.3 C1–C3 davomiyligi: Push/Pull quality gate, 2 daqiqalik sample delta va GTK membership helper | Wialon ingestion/repository/router/services, mileage service/tests, P0 qarorlari, HANDOFF | pytest (5 fayl) -> 64 passed, 4 subtests; py_compile va git diff --check -> exit 0 | C3 DB/ledger integratsiyasini va qolgan bosqichlar scope’ini aniqlash
Migration: `rehearse` DB’da upgrade/downgrade/upgrade muvaffaqiyatli; 0027–0028 pg_dump parity `postgres/schema.sql`da, schema drift + 4 eski yo‘l testi -> 40 passed.
D10 import filtrlash va 10^9 km Push regression avvalgi backend suite tekshiruviga kiritilgan; C1 conflict raw yozuvlarni saqlaydi va yangi baseline’gacha counter’ni HELD qiladi.
NOT TESTED: browser, API E2E, frontend build/typecheck, concurrency/PostgreSQL publish integration, production/deploy. `COPILOT_P0_3_FINISH.md` repozitoriyda topilmadi; C4–C11/D/F tafsilotlarini tasdiqlab bo‘lmadi.
2026-11-12 | Copilot SDK | P0.3 C1–C11, D va F yakuniy davomiyligi | mileage backend, 0029 migration, assets UI, testlar va docs | pytest -> 317 passed, 28 subtests; PostgreSQL parallel testi -> 1 passed
0029 upgrade/downgrade/upgrade rehearsal va 0027–0028 schema parity qayd etildi; D9 projection qarori va ochiq PENDING holatlar hujjatlandi.
`npx.cmd tsc --noEmit`, lint va production build muvaffaqiyatli; lint/build’da ish-order sahifalarida 2 avvalgi React Hook ogohlantirishi qoldi.
Keyingi: PENDING siyosatlarni tasdiqlash; API E2E, browser, jonli integratsiya va ishlab chiqarish tekshiruvlari bajarilmagan.

## 2026-11-13 — Repository cleanup
Task: remove dead/duplicate/backup files from the project folder (user approved the list; `toir-local-root.crt` kept).
Changed: 36 tracked deletions + untracked junk removed (see HANDOFF). No code, schema or migration edited.
Tested: `npx tsc --noEmit` exit 0, `npm run build` exit 0. Backend tests not run.
Next: user commits; then rehearse migration 0029 on `toir_rehearse`.

## 2026-11-13 — Vagon probegi: (a)–(e), Faza 3, Faza 5
Task: lokomotiv yozuvchisini tiklash, CLI bayrog'i, yagona run, boshlang'ich taklif/tasdiq, HELD sabablari, hisobot, hujjat.
Changed: `services/{assets,wialon,wialon_ingestion,wagon_mileage_run,mileage_opening}.py`, yangi `mileage_opening_bulk.py`, `wagon_mileage_reasons.py`, `wagon_mileage_report.py`, `cli.py`, `routers|schemas/mileage.py`, testlar, `docs/WAGON_MILEAGE_{AUDIT,RUNBOOK}.md`, `.gitignore`.
Tested: pytest 340 o'tdi (pg 11), alembic up/down/up, tsc/lint/build exit 0. Faza 4 (real run) va UI bajarilmadi.
Next: foydalanuvchi backend'ni qayta quradi, so'ng Faza 4.

## 2026-11-15 — Faza 4 (mahalliy real run)
Task: boshlang'ich taklif/tasdiq, real run, invariantlar, hisobot. Superadmin rejimi (`OPENING_BALANCE_ALLOW_SELF_APPROVAL`), `include-zero`, MissingGreenlet tuzatildi, D3 nol-km, hisobot yorlig'i.
Tested: pytest 350 o'tdi; real run completed, invariantlar 0 xato, ikkinchi run farqsiz. Brauzer/UI tekshirilmagan; 2.5 boshlanmagan.
Next: foydalanuvchi backend'ni qayta quradi va run'ni takrorlaydi; 16 bloklangan lokomotivni operator hal qiladi.

## 2026-11-15 — AD (LDAPS) login
Task: domen paroli bilan kirish (instruksiya bo'yicha). Changed: ad_auth.py, auth.py, schemas/auth.py, config, compose, requirements, login page, certs, docs/AD_LOGIN.md.
Tested: pytest 375 o'tdi, tsc/build 0. Jonli domen kirishi tekshirilmagan.
Next: foydalanuvchi AD_AUTH_ENABLED=true qilib qayta quradi va t.turakulov bilan sinaydi.

## 2026-11-16: AD kirish qayta loyihalandi (auth_source)
- Migratsiya `0030_user_auth_source`: `users.auth_source` (local|ad), `ad_username` (unique), `ad_object_guid` (unique), `hashed_password` NULL bo'la oladi, CHECK `ck_users_auth_credentials`. pg_rehearse'da up/down/up, AD user bor holatda downgrade va `schema.sql` bilan `users` parity tekshirildi.
- Kirish manbasi `auth_source` bo'yicha (login shakli bo'yicha emas). AD user: domen, parol saqlanmaydi, domen ishlamasa 503 (lokal fallback olib tashlandi). Local user: domenga murojaat yo'q.
- Servis akkaunti yo'q (variant B): AD user kiritilganda domenda tekshirilmaydi; `objectGUID` birinchi muvaffaqiyatli kirishda yoziladi, keyin boshqa GUID rad etiladi.
- Yangi: `POST /users/ad` (parolsiz), `POST /users/{id}/convert-to-ad` (admin, o'zini emas), CLI `user-convert-to-ad`. `POST /users` (lokal) faqat admin roli. AD userda parol reset 409.
- Audit: kirishda `details.auth_source`; o'tkazish `action=other, details.event=convert_to_ad`.
- UI: «Выдать доступ» (AD), aварийная lokal yozuv alohida, «Вход» ustuni, tahrirda AD ma'lumoti va «Перевести на вход через домен». Hujjat: docs/AD_LOGIN.md.

## 2026-11-16: Konfliktlar (probeg va pasport raqami)
- Tashxis: 50 ta bloklangan hisoblagichning sababi bir xil (668/668 juftda keyingi qiymat kattaroq). 279 pasport to'qnashuvidan 275 tasi faqat nolli raqam farqi, 4 tasi haqiqiy.
- Kod: `is_counter_advance` (blok o'rniga benign HELD), `wialon_counter_release` servisi + CLI `wialon-counter-release` (replay, dry-run, --inv-number, audit), `propose_field` nolli raqamni teng deb biladi, CLI `asset-conflicts-clean`. Sahifa matni yangilandi.
- Haqiqiy ma'lumotda oflayn tekshiruv (faqat o'qish): 49/49 lokomotiv xavfsiz ochiladi, 15320 o'qish tiklanadi, 323 benign HELD, 360 darvoza tomonidan ushlanadi (259 eski xabar, 101 katta qadam).
- Alohida topilma (tuzatilmadi): `audit_logs` da wialon_raw_receipts 438k, fixed_assets 300k, wialon_odometer_readings 44k qator; `_OPERATIONAL_TABLES` da `wialon_counter_states` (ko'plik) yozilgan, jadval esa `wialon_counter_state`.

## 2026-11-16: ТО sahifasi — Виды работ spravochnikdan, Gantt da sanani qo'lda ko'chirish
- Frontend: "Виды работ" legendasi `work_types` spravochnikdan (sort_order bo'yicha) + faqat ma'lumotda bor kodlar (masalan `test`); bosilsa shu kod bo'yicha filtr (kod bo'yicha, "ТО-1 — ТО-1" emas). Yangi kodlar uchun barqaror palitra rangi (`paletteForCode`).
- Gantt: chiziqni sudrab sanani ko'chirish (kursor grab/grabbing, 4 px dan kam bo'lsa oddiy bosish = karta, Esc bekor qiladi, bugundan oldin va oy oxiridan keyin mumkin emas). Tasdiqlash oynasi: tizim tavsiyasi / hozirgi / yangi sana, km ta'siri (`rescheduleImpact`), chegara oshsa sabab (>=5 belgi) va tasdiq belgisi majburiy. Kartada ham "Перенос срока" (klaviatura/telefon uchun).
- Backend: migratsiya `0031_plan_manual_date` (`scheduled_date_manual`, `recommended_date`, `reschedule_reason` + 2 CHECK). `PATCH /maintenance-plan/{id}` (`scheduled_date`, `reschedule_reason`, `reset_schedule`) va `POST /maintenance-plan/from-forecast`. Avtomatik prognoz (`upsert_scheduled_plan_with_created`) qo'lda sanani endi ustiga yozmaydi, faqat `recommended_date` ni yangilaydi. Faqat `scheduled` reja ko'chiriladi; o'tgan sana va 366 kundan uzoq rad etiladi.
- Xavfsizlik: frontend faqat backend `dateManual` yuborganda sudrashni yoqadi (eski backendda sudrash o'chiq).
- Tekshirildi: backend 435 test (pg_rehearse, migratsiya up/down/up, schema.sql parity 13 ustun), frontend 43 unit test, haqiqiy Edge brauzerida 14 + 5 tekshiruv.
- Ogohlantirish: migratsiya jonli bazaga `docker compose up --build frontend` orqali (backend bog'liqligi) avtomatik qo'llandi; keyingi safar `--no-deps` ishlatish.

## 2026-11-16: «Tirik reja» modeli to'liq joriy etildi
- Task: ТО rejalashni «oxirgi ТО'dan beri» + har texnika tempi + majburiyat yo'qolmasligi modeliga o'tkazish (taklif artifact'i bo'yicha).
- Backend: `maintenance_engine` (sof hisob: temp, 3 sana, допуск, kaskad, birlashtirish, ustuvorlik), `maintenance_obligations` (yuklash/baholash/saqlash), `maintenance_lifecycle` (yakunlash+kaskad, block/unblock/waive, uzilishlar, bazalar, KPI, health, soatlik ish, CSV import, shadow report). `reconcile_asset_plans` va `get_schedule` dvigatelga o'tdi. Migratsiya `0032_tirik_reja` (4 yangi jadval, intervalga rank/moto-soat/допуск/lead, rejaga yangi holatlar). CLI: `maintenance-shadow-report`, `maintenance-health`, `maintenance-baseline-import`.
- Frontend: «Живой план» kartasi (markerlar chizig'i, ishonch, ustuvorlik sabablari, qarorlar jurnali), bloklash/o'tkazish/baza/uzilish dialoglari, KPI paneli, jadvalda «Приоритет» ustuni, «Отменить план» olib tashlandi, har texnikaning o'z tempi.
- Tested: backend 481 test (pg_rehearse), migratsiya up/down/up + schema.sql parity (yangi jadvallar), jonli baza nusxasida (213 MB zaxira) ikki marta soatlik sikl: farqsiz. Frontend tsc/eslint 0, 57 unit test, haqiqiy Edge'da stub API bilan 18/18 (admin va operator).
- Jonli: migratsiya 0032 qo'llandi (zaxira `backups/pre0032_20261116_181356.dump`), 87 aktiv / 775 majburiyat, hammasining hisob boshi taxminiy; hujjat: docs/MAINTENANCE_LIVE_PLAN.md.
- Next: foydalanuvchi oxirgi ТО sanalari/probegini CSV bilan beradi; kaskad xaritasi va допуск qiymatlarini tasdiqlaydi; audit_logs va `wialon_counter_states` imlo xatosi (kechiktirilgan).

## 2026-11-16: Vagon probegi ishonchi D9 ga moslandi
- Topilma: reja vagon km'ini faqat kamida bitta `CONFIRMED` ledger qatori bo'lsa ishonchli deb olardi (qoida 10.11, `p02`); D9 (12.11) esa `ESTIMATED` ni ham proyeksiyaga kiritadi. 835 vagondan 589 tasida tasdiqlangan boshlang'ich, 481 tasida probeg bor, filtrdan 1 tasi o'tardi.
- Kod: `mileage_repository.has_approved_projection` (+ batch `approved_projection_asset_ids`, `estimated_projection_asset_ids`) `has_confirmed_projection` o'rniga; reja, naryad (`get_known_asset_mileage`) va ML shundan foydalanadi. `ESTIMATED` km li vagon `mileageEstimated` + ishonch `low` bilan chiqadi.
- Tested: backend 485 test (3 yangi pg + 2 yangi unit), frontend tsc/eslint 0, 57 unit test.
- Hali yo'q: vagon tempi (ledger'dan) — sanasiz vagon Gantda chiqmaydi; vagon uchun haqiqiy intervallar (me'yorlar) berilmagan.

## 2026-11-16: Vagon tempi wagon ledger'dan
- Sabab: vagonlarda `mileage_history`/snapshot yo'q edi, temp 0 bo'lib sana chiqmasdi (Gantda vagonlar ko'rinmasdi).
- Kod: `maintenance_engine.partial_day_rates` (qisman kuzatilgan kunlar shkalalanadi), `maintenance_obligations._wagon_ledger_rates` (ledger qoplagan oyna, faqat eligible CONFIRMED/ESTIMATED, faqat tasdiqlangan boshlang'ichli vagonlar), vagonlar guruhi 1 kundan tuziladi.
- Tested: backend 489 test (pg bilan); jonli nusxada (zaxiradan) vagonlar sanaga ega bo'ldi.

## 2026-11-16: jonli tizimning to'liq end-to-end tekshiruvi
- Task: jonli tizimni (foydalanuvchi ruxsati bilan) rollar, API, brauzer, ma'lumot sifati va infratuzilma bo'yicha tekshirish, nuqsonlarni tuzatish, test ma'lumotlarni tozalash, hisobot.
- Natija: 257 tekshiruv; 14 nuqson tuzatilib jonli tekshirildi (`/fixed-assets` qidiruvi 500, parol siyosati, tasdiqlash temp'i, opening supersede, audit hajmi va eksport, NUL belgi, `/asset-links/unmatched` 500, eskirgan rejalar, soatlik qayta yozish, mobil siljish, rol qo'riqchisi, interval formasi, CSP/no-store). 17 ochiq masala (P0: HTTPS, avtomatik zaxira, audit tarixini tozalash).
- Tekshirilgan: backend 516 test (pg_rehearse), frontend `tsc` 0 / 57 unit, jonli ТО oqimi 91/91, haqiqiy Edge'da 15/15 regressiya. Tozalash: ZZTEST qoldig'i 0, statik jadvallar xeshi bir xil.
- Hisobot: `docs/E2E_REPORT_2026-11-16.md`; skriptlar: `backend/scripts/e2e_live/`. Tekshirilmagan: haqiqiy AD/Wialon/GTK, WebSocket, chaos.

## 2026-11-16: AI yordamchi tizimi uchun TZ (TOIR'ga aloqasiz)
- Task: foydalanuvchi yuborgan `message.txt` bo'yicha AI yordamchi tizimi to'liq texnik topshirig'ini yozish.
- Fayl: `docs/AI_ASSISTANT_TZ.md` (yangi, faqat hujjat; TOIR kodi, DB, migratsiya o'zgarmadi).
- Tested: kod emas, shuning uchun test yo'q; § havolalari qo'lda to'liq tekshirilmagan.
- Keyingi qadam: `docs/HANDOFF.md` dagi TOIR vazifasiga qaytish.

## 2026-11-16: barcha ochiq masalalarni bartaraf etish (O1–O17)
- Task: foydalanuvchi buyrug'i «barcha aniqlangan kamchilik, mantiq xatolari va noqulayliklarni bartaraf et»; tasdiqlar: audit telemetriyasini o'chirish, `test` interval/demo xodimlarni tozalash, HTTPS (HTTP ham qolsin).
- O'zgargan: backend (`auth`, `audit_log`, `references`, `maintenance*`, `schemas`, `cli`, `wialon_health`), frontend (`api-base`, `api`, `use-realtime`, jadval sahifasi, users), `docker-compose.yml`, `Caddyfile`, `.gitattributes`, `scripts/backup_loop.sh`, testlar (`test_fixall_units.py`, `test_fixall_pg.py`, `api-base.test.ts`), `e2e_live/t10_fixall_verify.py`.
- Tested: backend 553, tsc/eslint/62 unit, jonli 32/32 + Edge 14/14, ZZTEST qoldig'i 0. NOT tested: mijoz PC'larida sertifikat, Windows `curl` HTTPS, avtomatik dumpdan tiklash.
- Keyingi qadam: sertifikatni mijozlarga o'rnatish, commit, Wialon `cneh`.

## 2026-11-16: PROJECT.md yangilandi, tiklash va auditlar
- Task: foydalanuvchi to'liq ruxsat berdi; PROJECT.md ning 12 va 15-bo'limlari hozirgi holatga keltirildi.
- Tekshirildi: `auto-*.dump` ni `pg_rehearse` ga tiklash (73 jadval, `0032_tirik_reja`, fixed_assets 1075 = jonli, users 18 = jonli); `test_schema_drift` 5/5; `npm audit --omit=dev` (3 ta: next/postcss, zod, xlsx — tuzatish katta o'zgarish, bajarilmadi).
- NOT tested: GitHub Actions natijasi, haqiqiy AD paroli, mijoz PC'larida sertifikat.
- Keyingi qadam: biznes qarorlar va vagon intervallari/baseline ma'lumotlari (foydalanuvchidan).

## 2026-11-16: Karta (xarita) bo'limi
- Task: Аналитикадан keyin «Карта» bo'limi, Google xarita, Wialon va GTK dan har bir asosiy vosita qayerdaligini ko'rsatish.
- Qo'shildi: migratsiya `0033_wialon_position` (Wialon `lat/lon/position_at`), Wialon pozitsiyasini o'qish/saqlash, `GET /api/v1/map/assets` (`routers|services|repositories|schemas/asset_map.py`), `app/dashboard/map/` (Google xarita + klaster, kalitsiz zaxira variant), `lib/map-view.ts`, `lib/api.ts`, yon menyu, Dockerfile/compose/`.env.example` (`GOOGLE_MAPS_API_KEY`), testlar (`test_asset_map.py`, `map-view.test.ts`), `e2e_live/t11_map_verify.py`, `browser/b05_map.mjs`.
- Tested: backend 569, tsc/eslint 0 xato, 68 unit; migratsiya up/down/up (pg_rehearse) va jonli; jonli API 19/19, Edge 9/9; ZZTEST qoldig'i 0. NOT tested: Google kaliti bilan interaktiv xarita (kalit yo'q).
- Keyingi qadam: Google kalitini olib `.env` ga qo'yish va frontendni qayta qurish.

## 2026-11-17: Karta — OpenStreetMap zaxirasi (kalitsiz)
- Task: Google kaliti (karta) yo'q, shuning uchun Google (kalit bilan) + OpenStreetMap (kalitsiz) birga.
- Qo'shildi: `leaflet`, `leaflet.markercluster` (+tiplar), `app/dashboard/map/_components/OsmAssetMap.tsx`, `app/dashboard/map/page.tsx` (Google → OSM → eski embed), `browser/b05_map.mjs` (OSM tekshiruvlari).
- Tested: `tsc` 0 xato, `eslint` 0 xato, 68 unit, `npm run build` OK; frontend jonli qayta qurildi (healthy); Edge 10/10 (OSM plitkalari 9/9 yuklandi, klaster, popup, filtr, master doirasi, telefon eni); ZZTEST qoldig'i 0. NOT tested: Google kaliti bilan xarita.
- Keyingi qadam: (ixtiyoriy) Google kaliti; 401 bog'lanmagan aktivni bog'lash.

## 2026-11-17: Karta — vagonlar lokomotiv bilan (GTK sostavi)
- Task: vagonlarda GPS yo'q; sostavdagi tortuvchi lokomotiv (elektrovoz/teplovoz) joyida vagonlarni ham xaritada ko'rsatish.
- O'zgardi: `backend/app/{repositories,services,schemas,routers}/asset_map.py` (yangi manba `train`, `list_train_positions`), `lib/map-view.ts`, `lib/api.ts`, `app/dashboard/map/page.tsx`, `GoogleAssetMap.tsx`, `OsmAssetMap.tsx`, testlar (`test_asset_map.py` 21, `map-view.test.ts`), `e2e_live/t11_map_verify.py`, `browser/b05_map.mjs`.
- Tested: backend `test_asset_map.py` 21 (PG bilan); to'liq to'plam 573 o'tdi, 1 yiqildi (`test_maintenance_schedule_interval_km_pg`, sana bog'liq, mening o'zgarishimga aloqasi yo'q); tsc/eslint 0 xato; 69 unit; build OK; backend+frontend jonli qayta qurildi (healthy); jonli API 25/25, Edge 11/11; ZZTEST qoldig'i 0. Jonli natija: Wialon 87, sostav 478, GTK 91.
- Keyingi qadam: `test_maintenance_schedule_interval_km_pg` ni tuzatish (17-noyabrdan boshlab yiqiladi, sanani 16-noyabrga qo'ysak o'tadi).

## 2026-11-17: Karta — «Без координат» tafsilot sahifasi
- Task: «Без координат: 419» yozuvini bosilganda alohida sahifa: qaysi aktiv, qancha vaqt, qayerdan, nega.
- O'zgardi: `backend/app/{repositories,services,schemas,routers}/asset_map.py` (`GET /map/unplaced`, `classify_unplaced`, `find_gtk_candidate`, `build_unplaced`), `lib/map-view.ts` (tiplar, `reasonExplanation`, `sinceText`, `sourceText`, `candidateText`), `lib/api.ts`, `app/dashboard/map/page.tsx` (chip = Link), `app/dashboard/map/unplaced/page.tsx` (yangi), `GoogleAssetMap.tsx` (kalit keyin rad etilsa OSM ga o'tish), testlar (`test_asset_map.py` 29, `map-view.test.ts` 75), `e2e_live/t11_map_verify.py`, `browser/b06_unplaced.mjs`, `b05_map.mjs`.
- Tested: `test_asset_map.py` 29 (PG bilan), to'liq to'plam 581 o'tdi, 1 yiqildi (sanaga bog'liq eski `test_maintenance_schedule_interval_km_pg`); tsc/eslint 0 xato; 75 unit; build OK; backend+frontend jonli (healthy); jonli API 50/50 (t11), Edge b05 11/11 va b06 11/11; ZZTEST qoldig'i 0.
- Topildi: serverdagi `.env` dagi Google kaliti Google formatida emas (`AIza` bilan boshlanmaydi) va Google `InvalidKeyMapError` qaytaradi; xarita OSM ga o'tadi. `.env` ochilmadi.
- Keyingi qadam: to'g'ri Google Maps kalitini qo'yish (yoki `GOOGLE_MAPS_API_KEY` ni `.env` dan olib tashlash); 44 ta vagonni GTK ga bog'lash (karta ОС).

## 2026-11-17: Tozalash (keraksiz fayl va o'lik kod)
- Task: keraksiz fayllarni hujjatlash, o'lik kodni aniqlash va o'chirish.
- O'zgardi: frontend 57 ta yetib bo'lmaydigan fayl (`components/ui/*`, `theme-provider`, `lib/i18n.tsx`, `hooks/`, `styles/globals.css`), `public/` 9 rasm, `.gitkeep`; backend 14 o'lik funksiya/klass (repositories/services/schemas); `package.json` va `package-lock.json` (37 paket). Yangi: `docs/CLEANUP_2026-11-17.md`.
- Tested: tsc 0 xato, eslint 0 xato, 75 unit, `npm run build` OK (paketlardan keyin ham), backend 581 o'tdi + 1 eski sanaga bog'liq xato. NOT TESTED: Docker image qurish, jonli brauzer, joylash.
- Keyingi qadam: `docker compose build frontend` + `up -d --no-deps frontend`, so'ng Edge E2E (`b01`, `b05`, `b06`); `docs/CLEANUP_2026-11-17.md` 3-bo'limidagi nomzodlar bo'yicha qaror.

## 2026-11-17: Vesovoy (vagon tarozisi) Access bazalarini o'rganish
- Task: `Bridge_Scale 93.mdb` va `Bridge_Scale 97.mdb` tuzilmasi, bog'lanishi va mantiqini o'rganish.
- O'zgardi: `.gitignore` (`*.mdb`, `*.accdb`, `*.ldb`, `*.laccdb`), yangi `docs/VESOVOY_ANALYSIS.md`. Kod va baza o'zgarmadi.
- Tested: Access nusxalari scratchpad'da `pyodbc` (ACE 64-bit, ReadOnly) bilan o'qildi; jonli PostgreSQL faqat SELECT. Prototip bog'lash: sostavlarning 88% i lokomotiv garaj raqami + vaqt bo'yicha GTK ga topildi. NOT TESTED: haqiqiy `.ecg` fayllar, vagon darajasidagi TOIR bog'lash, 7-bo'limdagi savollar (egasi javobi).
- Keyingi qadam: egasidan `docs/VESOVOY_ANALYSIS.md` 7-bo'lim javoblari, so'ng import usuli (eksport/ETL) va ТО intervali (tonna/reys) bo'yicha reja.

## 2026-11-17: Vesovoy (tarozi) real rejim arxitekturasi
- Task: ikki tarozi (93, 97) ma'lumotini doimiy olib kelish, GTK/ОС bilan bog'lash, dinamik to'g'rilash.
- O'zgardi: yangi `backend/app/{models,schemas,routers,services}/scales*.py`, `alembic/versions/0034_scales.py`, `postgres/schema.sql`, `core/permissions.py` (`scales.*`), `core/config.py`, `main.py` (router, audit istisnosi), `cli.py` (`scales-rematch`), `services/audit_log.py`; `scripts/scales_collector/` (collector, README, install_task.ps1); frontend `lib/scales-view.ts` (+test), `lib/api.ts`, `app/dashboard/scales/page.tsx`, menyu; hujjatlar `docs/SCALES_ARCHITECTURE.md`, `VESOVOY_ANALYSIS.md`; `.gitignore`.
- Tested: `test_scales.py` 14 (pure 11 + PG 3, haqiqiy hajmli bazada ham); to'liq backend toza bazada 595 o'tdi + 1 eski sanaga bog'liq xato; migratsiya down/up; tsc/eslint 0 xato, 80 unit, build OK. Haqiqiy ikki tarozidan 55 249 sostav/595 734 vagon sinov bazasiga yuklandi: GTK oynasida 88% taniladi, tarkib 98% mos. Joylandi: backend+frontend healthy, alembic `0034_scales`, jonli endpointlar tokensiz 401.
- NOT TESTED: UI ma'lumot bilan (jonli), kollektorning doimiy rejimi va Task Scheduler, jonli bazaga yuklash (token `.env` da yo'q).
- Keyingi qadam: foydalanuvchi `scripts/scales_collector/README.md` bo'yicha token qo'yadi, backfill va `install_task.ps1` ishga tushiradi; keyin ТО intervaliga tonna/reys (qaror).

## 2026-11-17 (kech): Vesovoy vagon tartibi, kollektor jonli ishga tushirildi
- Task: GTK tartibi tasdiqlandi, vagonga aniq tonna; foydalanuvchi buyruqlari `pyodbc` (venv) xatosi berdi.
- O'zgardi: `0035_scale_car_net`, `scales_matching.assign_units_to_carriages`, rematch/asset_work (`exact_share`), `docker-compose.yml` (`SCALES_INGEST_TOKEN`), kollektor (https + ildiz sertifikat, HY109 bo'yicha sana skani), `install_task.ps1` (pyodbc o'zi o'rnatadi), README, docs.
- Tested: `test_scales.py` 15, backend toza bazada 596 o'tdi + 1 eski xato, migratsiya down/up, tsc/eslint 0 xato. Joylandi (backup `pre_scale_net_20261117_1552.dump`). Jonli: backend tokenni oldi, birinchi o'tish 93: 1446 sostav/21 408 vagon, 97: 2826/41 225 yuklandi.
- NOT TESTED: UI jonli ma'lumot bilan, doimiy rejim va Task Scheduler.
- Keyingi qadam: `install_task.ps1`; `/dashboard/scales` ni tekshirish.

## 2026-11-17 (kech): Vagonlar daftari (qaysi vagon, qachon, qancha yuk)
- Task: har bir vagonning reyslari va tonnasi: mantiq va realizatsiya.
- O'zgardi: yangi `services/scales_trips.py`, `/scales/wagons`, `/scales/wagon-trips`, `/scales/wagon-trips/export.csv`, sxemalar; `asset_work` (taxminiy sostavlarda ham ulush); status hisobi (GTK tarixigacha alohida); frontend `WagonLedger.tsx`, `lib/scales-view.ts`, `lib/api.ts`; e2e `t12_scales_verify.py`, `browser/b07_scales.mjs`.
- Tested: `test_scales.py` 15; backend toza bazada 596 o'tdi (+1 eski xato); tsc/eslint 0 xato, 83 unit; jonli API `t12` (data tekshiruvlari PASS; faqat «kollektor jonli» FAIL: doimiy vazifa o'rnatilmagan); Edge `b07` 11/11 (telefonda yon siljish topildi va tuzatildi); ZZTEST qoldig'i 0.
- Xato (o'zimniki): `rehearse_env.sh` ni `docker compose` bilan bir shellda yuklab, backendni noto'g'ri bazaga ulab qo'ydim (crashloop); toza shellda qayta yaratildi, ma'lumot yo'qolmadi. Qoida: sinov env'ini compose bilan aralashtirmaslik.
- Keyingi qadam: `install_task.ps1`.

## 2026-11-17 (kech): Весовая boshqaruv markazi va kartochkalar
- Task: sahifa va undan o'tiladigan sahifalarni maksimal ma'lumotli, ko'p join li, tushunarli va ijodiy dizaynda qilish.
- O'zgardi: yangi `services/scales_insights.py`, `schemas/scales_insights.py`, endpointlar `/scales/overview`, `/trains/{id}`, `/wagon-card`, `/loco-card/{id}`; frontend `lib/scales-insights.ts` (+test), `_components/{viz,Overview,cards}.tsx`, sahifalar `train/[id]`, `wagon/[key]`, `loco/[id]`, asosiy sahifa qayta tuzildi, jadvallar havolali; e2e `t12` (+30 tekshiruv), `b08_scales_cards.mjs`.
- Tested: `test_scales_insights.py` + `test_scales.py` 16; backend toza bazada 597 o'tdi (+1 eski xato); tsc/eslint 0 xato, 89 unit, build OK; jonli API t12: 57 PASS (faqat «kollektor jim» FAIL: doimiy vazifa yo'q); Edge b07 11/11, b08 11/11 (telefon kengligi ham); skrinshotlar ko'rib chiqildi; ZZTEST qoldig'i 0.
- Keyingi qadam: `install_task.ps1`; vagonlarni ОС ga bog'lash.

## 2026-11-17 (kech): Karta qayta dizayn va pozitsiya tarixi
- Task: karta sahifasini Весовая kabi kuchli qilish; «qaysi vagon qachon qayerda edi, qaysi tortuv agregat bilan, nima qilgan».
- O'zgardi: yangi `0036_position_history`, `models/position_history.py`, `services/position_history.py` (yozish qoidasi, Wialon/GTK kancalari, backfill), `WialonClient.fetch_tracks`, CLI `wialon-track-backfill`, `services/asset_history.py` + `GET /map/history`, retention; frontend `lib/map-history.ts` (+test), `TrackMap.tsx`, sahifa `map/history/[key]`, `map/page.tsx` qayta tuzildi (KPI, filtrlar, Составы/Единицы/Сводка, inspektor); e2e `t13`, `b09`, `b05` yangi interfeysga moslandi.
- Tested: backend toza bazada 601 o'tdi (+1 eski xato), `test_asset_history.py` 4; tsc/eslint 0 xato, 97 unit, build OK; jonli: t11 44 PASS, t13 25 PASS, Edge b05 11/11, b06 11/11, b09 12/12; Wialon backfill 87 birlik/206 704 nuqta; ZZTEST qoldig'i 0.
- Topildi/tuzatildi: sinxron testi commit sonini sanaydi (kanca commit qilmasligi kerak); telefonda grid elementi `min-w-0`siz kengayardi; «trek boshlanishi» global minimum edi (endi shu aktivlar bo'yicha).
- Backup: `backups/pre_poshist_20261117_2055.dump`.

## 2026-11-17 (kech): Xaritada ikonkalar va masshtabdagi poyezdlar
- Task: nuqtalar o'rniga elektrovoz/teplovoz/vagon ikonkalari; poyezd aniq ketma-ketlik va kerakli o'lchamda.
- O'zgardi: `services/train_formation.py` + `schemas/train_formation.py` + `GET /map/trains`; frontend `lib/map-icons.ts` (+test), `OsmAssetMap.tsx` qayta yozildi (ikonkalar, poyezd ikonkasi, zoom ≥16 masshtabdagi formatsiya, tanlash/popup), `map/page.tsx` (legenda, poyezdlar), e2e `t14`, `b10`, `b05` moslandi.
- Tested: backend toza bazada 606 o'tdi (+1 eski xato), `test_train_formation.py` 5; tsc/eslint 0 xato, 105 unit, build OK; jonli: t14 16 PASS, Edge b05 11/11 (2 marta), b06 11/11, b09 12/12, b10 8/8; ZZTEST qoldig'i 0; skrinshotlar ko'rildi (poyezd temir yo'l izi bo'ylab).
- Topildi/tuzatildi: tanlash har safar hamma markerni qayta chizardi va popup bilan poyga holati bergan (`getRootNode`); endi faqat ikkita ikonka almashadi.

## 2026-11-17 (kech): GTK saytini o'rganish — GTK treki/probegi bormi?
- Task: GTK'dan Wialondan tashqari probeg olish mumkinmi.
- O'zgardi: faqat hujjatlar (`DECISIONS.md` #58 qayta yozildi, `HANDOFF.md`); kod/baza o'zgarmadi. Skriptlar scratchpad'da (faqat GET).
- Tested (o'qish): 1-akkaunt faqat poyezd sahifasi (probeg yo'q); 2-akkaunt: `get_vehicles` 242, `get_track` ishladi, 36 lokomotiv × 2 kun GTK vs Wialon median 0,96, GTK'da teshiklar.
- Xato: dastlab "GTK'dan probeg yo'q" deb yozdim (faqat 1-akkaunt asosida) — tuzatildi. Keyingi qadam: sinxron rejasi (yangi jadval) tasdiqlanishi.

## 2026-11-17 (tun): GTK GPS kanali + GPS sahifasi + birlashgan xarita
- Task: Wialon va GTK GPS alohida (trek, probeg, xarita), TOIR xaritasida birlashtirish va farqlarni ko'rsatish.
- O'zgardi: migratsiya `0037_gtk_gps`; `integrations/gtk_gps_client.py`, `services/{gps_compare,gtk_gps,gps_overview}.py`, `repositories/gps.py`, `routers/gps.py`, `schemas/gps.py`, `models/gtk_gps.py`; `asset_map` (repo/schema/service), `asset_history` (source filtri), config, compose, CLI `gtk-gps-backfill`, `main.py`; frontend `/dashboard/gps`, `/dashboard/gps/[assetId]`, `lib/gps-view.ts`, xarita sahifasi va `OsmAssetMap`; e2e `t15`, `b11`, `t11`/`b10` moslandi.
- Tested: backend 641 o'tdi (+1 eski xato), tsc/eslint 0, 125 unit, build OK; jonli: t15 40/40, t11 44/44, t13/t14 o'tdi, brauzer b11 17/17, b05 11/11, b09 12/12, b10 8/8; ZZTEST qoldig'i 0. Backup `backups/pre_gtkgps_20261117_2322.dump`.
- Topildi/tuzatildi: (1) birinchi xulosam («GTK'dan probeg yo'q») noto'g'ri edi; (2) 30 kunlik yuklash hamma trekni xotirada ushlardi -> paketlar; (3) tugamagan sinxron «failed» ko'rinardi -> faqat tugagan ishga tushirish; (4) test muhitini `docker compose` bilan bir shellda yuklash backend'ni buzdi (yana!) -> toza shellda qayta yaratildi.


- 2026-11-17: menyu qayta guruhlandi: «GPS: Wialon ↔ GTK» ostida «Карта», «Данные GTK», «Данные Wialon» (ichkarida); brauzerda admin/master uchun ko'rildi.

## 2026-11-18 (tun): GPS analitikasi (sabab, yagona trek, sog'lik), filtrlar/drawer/eksport, vagonlar bo'limi
- Task: `docs/ROADMAP_GPS_PROBEG_2026-11-18.md` bo'yicha P0–P3, P4 (faqat dry-run), P5 (AI siz: qoidali belgilar va izohlar).
- O'zgardi: migratsiya `0038_gps_analytics`; `services/{gps_analytics,gps_assessment,wagon_gps,gps_wagons,gps_overview}.py`, `routers/gps.py`, `schemas/gps.py`, `repositories/gps.py`, models, CLI `gps-analytics`, `gtk_gps` sikliga ulandi; frontend `/dashboard/gps` (filtr/facet/drawer/URL/eksport/sog'lik paneli), `/dashboard/gps/wagons`, `/dashboard/gps/wagons/[key]`, menyu (Карта, Данные GTK, Данные Wialon, Вагоны); e2e `t15` (70), `b11`, `b12`; testlar `test_gps_analytics.py`, `test_gps_analytics_pg.py`.
- Tested: backend 667 o'tdi (+1 eski xato), tsc/eslint 0 xato, 149 unit, build OK; jonli: t15 70/70, t11/t13/t14 85/86 (1 INFO), brauzer b05 11, b09 12, b10 8, b11 17, b12 15; ZZTEST qoldig'i 0. Backup `backups/pre_gpsanalytics_20261118_0033.dump`.
- Topildi/tuzatildi: faqat GTK bor birlikda haversine GTK'ning o'z masofasidan 19–27% katta chiqdi -> GTK `distance`i; vagon dry-run dastlab ledger oynasi mos emasligi uchun 15× farq ko'rsatdi -> ledger davrlari bo'yicha proporsional; wagons sahifasi telefonda yon aylanardi (`min-w-0`); bash heredoc xatolari -> fayl orqali.
- Ochiq: ledger'ga ulash (P4 oxirgi qadam) tasdiq kutadi; GTK 30 kunlik tarixi qayta yuklanmoqda (orqa fonda).

## 2026-11-18 (ertalab): aniqlangan kamchiliklarni tuzatish va rejalarni yakunlash
- Task: GTK mustaqilligini tekshirish; odometrni uchinchi manba qilish; yetim «ishlayotgan» yozuvlar; eski test xatolari; 31 kunlik tezlik; vagon dvigateli (P4) integratsiyasi.
- O'zgardi: migratsiya `0039_gps_odometer_heartbeat`; `gps_analytics` (odometr, ishonch), `gps_assessment` (odometr yuklash/saqlash/izoh), `gtk_gps` (`close_stale_runs`, heartbeat), `audit_log` (retention), `wagon_gps.make_track_fallback` + `wagon_mileage_run` (bayroq ortida), config/compose; frontend odometr ustuni; testlar (`test_gps_analytics*.py`, `test_gtk_gps_pg.py`, `test_wagon_mileage_run_pg.py` +1, 2 ta eski test tuzatildi); e2e `t15` (73), `b12` (sinxronlash mustahkamlandi).
- Tested: backend 671 o'tdi, 0 xato; tsc 0 xato; jonli: t15 73/73, b05 11, b09 12, b10 8, b11 17, b12 15 (3 marta ketma-ket); sahifa tezligi 0,33 s (31 kun, facets), sog'liq 0,14 s; yetim run'lar yopildi (0 ta tugamagan). Backup `backups/pre_gps0039_20261118_0803.dump`.
- Topildi: (1) jonli bazada o'z-o'ziga qo'shilish bilan diagnostika so'rovi ~10 daqiqa yuk berdi -> darhol to'xtatildi (bundan keyin jonli bazada faqat chegaralangan so'rovlar, statement_timeout bilan); (2) uzoq GTK tarix yuklash juda sekin (GTK eski oynalarga sekin javob beradi) — 14 kunga qisqartirib qayta ishga tushirildi.
- Ochiq: trek-zaxirani yoqish (qaror foydalanuvchida).

## 2026-11-18 (kun): Ovozli buyruq markazi (qoidali, lokal, tekin)
- Task: `docs/ROADMAP_OVOZLI_YORDAMCHI_2026-11-18.md` P0–P4: yozma va ovozli buyruqlar bilan tizimni boshqarish, erkin suhbatsiz.
- O'zgardi: migratsiya `0040_assistant`; `services/assistant/{normalize,numbers,entities,parser,catalog,engine,registry,types,speech}.py` va `handlers/*` (27 niyat, 3 yozuv executori); `routers/assistant.py`; `schemas/assistant.py`; `whisper/` konteyneri + compose; frontend `components/assistant/*`, `lib/assistant.ts`, admin sahifa; e2e `t16`, `b13`; testlar `test_assistant_{parser,engine_pg,handlers_pg,speech}.py`.
- Tested: backend 813 o'tdi (0 xato), 123 oltin jumla (uz/ru) va katalogning barcha misollari o'z niyatiga tushadi.
- Topildi/tuzatildi: katalog to'qnashuvlari (nav/summary/gps.km/mileage...), ko'p so'zli ibora va qisqa o'zak (`*`) muammolari; naryad raqami faqat «naryad N» ko'rinishida (oldindagi raqam texnika); `gtk_gps_runs` audit shovqini (11 501 qator/kun) — auditdan chiqarildi.

## 2026-11-18 (kechqurun): Ovoz tushunish darajasi
- Task: foydalanuvchi: buyruqlar 40–50% aniqlanyapti va tasdiqlashga majbur. Majburiy tasdiq olib tashlandi, parserga xato-tuzatuvchi qatlam, Whisper `small` + til tanlash + prompt.
- O'zgardi: `services/assistant/repair.py` (yangi), `parser.py`, `speech.py` (prompt_uz/ru), `whisper/{app.py,Dockerfile}`, `docker-compose.yml` (model small), `lib/assistant.ts` (+test), `components/assistant/AssistantCenter.tsx` («Исправить»), testlar (`GARBLED`, engine PG).
- Tested: backend 853 o'tdi, tsc + 165 unit; backend/frontend jonli joylandi. NOT TESTED: o'zbekcha real aniqlik, `small` kechikishi.
- Keyingi: whisper `small` image'ini joylash va o'zbekcha yozuvlar bilan o'lchash.

## 2026-11-18 (kech): AGMK tahlili asosida tekshiruv
- `entities.numbers_in`: standart (GOST/ГОСТ/ISO…) va «yil» raqamlari chiqarildi; yangi test. Backend 862 o'tdi, backend jonli joylandi (`--no-deps`). Ko'p bosqichli naryad dialogi qilinmadi (tasdiq kerak).

## 2026-11-18 (kech): ko'p bosqichli dialog
- `schemas/assistant.py` (DialogState), `engine.py`, `parser.py` (create fe'li), `lib/assistant.ts`, `AssistantCenter.tsx`; testlar: backend 864 o'tdi, frontend 165, tsc xatosiz. Backend+frontend jonli joylandi (`--no-deps`). Wake word va LLM/RAG qilinmadi.

## 2026-11-19: yordamchi tugmasi va shaxsiy tarix
- Changed: `AssistantCenter.tsx` (FAB, kichik modal, tarix ko'rinishi, foydalanuvchi kaliti), `routers/assistant.py` + `schemas` (`/assistant/history`), `lib/api.ts`, `lib/assistant.ts`, `components/ui/icons.tsx`, yangi `browser/b14_assistant_fab.mjs`.
- Tested: backend 865, unit 165, tsc; jonli brauzer b14 7/7 va b13 13/13; ZZTEST tozalandi (qoldiq 0). Telefon haqiqiy qurilmada sinalmadi.

## 2026-11-19: naryad formasi avtomatikasi
- Changed: migratsiya `0041_work_order_audit_duration`, `models/{work_orders,maintenance}.py`, `schemas/{work_orders,references}.py`, `repositories/work_orders.py`, `services/work_orders.py`, `postgres/schema.sql`; frontend `components/ui/search-select.tsx`, `lib/work-order-defaults.ts` (+test), `CreateWorkOrderModal`, `ViewEditOrderModal`, `WorkOrderList`, `RepairItemsModal`, `repairDraft.ts`, spravochnik `directories/work-types`; testlar `test_work_order_automation_pg.py`, `e2e_workorders.py` (+3 tekshiruv), `browser/b15_work_order_form.mjs`, `b16_work_type_duration.mjs`.
- Tested (lokal, tajriba bazasi + lokal next start): backend 871 o'tdi, unit 171, tsc/build, b15 12/12, b16 4/4. Jonli serverda deploy qilinmadi, migratsiya jonli bazada ishga tushmadi.

## 2026-11-20: gibrid nutq tanish
- Changed: `lib/browser-stt.ts` (+test), `components/assistant/useBrowserStt.ts`, `AssistantCenter.tsx` (parallel tanish, tanlov), `config.py`/`schemas`/`speech.py` (`browser_stt`), `docker-compose.yml`, yangi `browser/b15_hybrid_stt.mjs`.
- Tested: unit 178, tsc, backend speech/parser; jonli brauzer b15 5/5 (soxta SpeechRecognition), b14 8/8, b13 13/13; ZZTEST tozalandi. NOT TESTED: haqiqiy Google tanuvchisi.

## 2026-11-20: jurnal bo'yicha tuzatishlar
- Changed: `repair.py`, `catalog.py` (_OPEN o'zaklari, sys.bye, salomlashuv, думпкар), `numbers.py` (tartib son, ajralgan so'zlar), `handlers/system.py`, `speech.py`, testlar. Backend 882 o'tdi, jonli backend joylandi. NOT TESTED: haqiqiy ovozda.

## 2026-11-22 — audit tuzatishlari
Vazifa: tarozi kollektori, GTK poyezd yopish, vagon dvigatel. O'zgargan: `backend/app/repositories/gtk.py`, `services/gps_wagons.py`, `app/dashboard/map/page.tsx`, `docker-compose.yml`; Windows vazifa TOIR-Scales-Collector (5 daqiqalik trigger). Tekshirildi: SQL (open 37, ledger bugun), tsc. Tekshirilmadi: brauzer, testlar. Keyingi: ТО boshlang'ich ma'lumotlari, HTTP/dump qarorlari.

## 2026-11-23 — Справочник ОС «Паспорт 360°»
Yangi: `backend/app/services/asset_overview.py`, `POST /fixed-assets/overview`, `components/fixed-assets/asset-360-dialog.tsx`, jadvalga 4 ustun, `lib/api.ts` overview, `browser/b17_asset360.mjs`. Tekshirildi: Edge 11/11, tsc, eslint. Tekshirilmadi: master/management, unit test. Keyingi: overview uchun pytest, master testi.

## 2026-11-23 — GPS vagonlar sana oralig'i
`components/gps/PeriodPicker.tsx`, `lib/gps-analytics.ts` (date_from/date_to), ikkala vagon sahifasi, `lib/api.ts`, backend `gps_wagons.py` + `routers/gps.py`, `browser/b18_wagons_period.mjs`. Tekshirildi: Edge 6/6, unit 178, tsc. Tekshirilmadi: pytest. Keyingi: backend test.

## 2026-11-23 — yangi mavzular
Rassvet (qum+terrakota) va Sakura (atirgul+siren): CSS tokenlar + hover/active/karta/tugma qoidalari. Edge 11/11. Tekshirilmadi: boshqa sahifalar ko'rinishi.

## 2026-11-23 — O'rtacha kunlik probeg (ТО и ремонты)
- Yangi: backend/app/services/avg_daily_mileage.py, GET /maintenance-avg-daily-mileage (master — faqat o'z uchastkasi), frontend app/dashboard/maintenance/_components/AvgDailyMileage.tsx, tests/test_avg_daily_mileage.py (6 unit test o'tdi).
- Qoida: (uchastka, tur) guruhi; faol = status operational; katta ro'yxat 10–100% max, kichik 80–100%; oxirgi 7 kun: lokomotivlar asset_meter_daily, vagonlar wagon_mileage_ledger (active, eligible); ma'lumot yo'q bo'lsa son chiqmaydi.
- Jonli bazada compute() ishladi (ЖДЦ-1 vagon 40.91, lokomotiv 92.76 km/sutki va h.k.). Brauzer/e2e tekshirilmadi.
- Eslatma: `docker compose up --build` bake xatosi beradi → COMPOSE_BAKE=false bilan `docker compose build`.

## 2026-11-23 — /dashboard/maintenance ixchamlashtirish
- Yangi Fold.tsx (yig'iladigan panel, holati localStorage'da). «Тип техники и виды работ» va «Показатели и сводка» panellari yopiq boshlanadi, «Средний суточный пробег» ham yopiq. Kartochka bosilsa hisob oynasi ochiladi (/maintenance-avg-daily-mileage/detail).
- Edge testi b20_maintenance_folds.mjs 5/5 o'tdi (test akkaunt o'chirildi). Telefon ko'rinishi tekshirilmadi.

## 2026-11-23 — Prognoz yangi normaga ulandi
- maintenance_obligations.py: PaceBook.section_norms (uchastka×tur, kamida 3 texnika GPS ma'lumoti bilan); Context.pace_km: ma'lumoti yo'q → Pace(0,"none") → «Без прогноза» (yangi sabab no_pace_data); 1–6 kun ma'lumot → norma bilan aralashadi; ≥7 kun → o'z tezligi (to'xtab turgan texnika normaga tortilmaydi); norma yo'q bo'lsa tekis 200 km/sutka taxmin ishlatilmaydi.
- Testlar: 82 o'tdi (lokal). Jonli: remontdagi (repair/maintenance) texnika 0 ta, ma'lumotsizlar hammasi operational. Eski mantiqda 20 texnika tezligi 0 edi, yangisida 3 ta.
- Eslatma: serverda e2e ishga tushirilmadi; GTK sync bitta IntegrityError (restartdan keyin) kuzatildi.

## 2026-11-23 — Baseline shablon CSV (ТО-1/2/3)
- docs/templates/maintenance_baseline_TO1-3_template.csv: 86 texnika × 3 interval = 258 qator (faqat o'qish SQL bilan yaratildi, bazaga yozilmadi). To'ldiriladigan ustunlar: done_at, odometer_km (hours, note ixtiyoriy). Ma'lumot qo'shilgani yo'q — import hali ishga tushirilmadi.
- Topildi: inv_number 38956 ikki dizelga tegishli (3189-38956 probeg 0 va 3188-38956 probeg 1260, ЖДЦ-2) — import bu qatorlarni rad etadi.

## 2026-11-23 — AUTH-01 (1–2-qadam): mahalliy parollarni olib tashlash rejasi
- 1: zaxira backups/pre_auth01_20261123_1929.dump (529 MB; pg_restore -l bilan tarkibi o'qildi).
- 2: backend/tests/test_auth01_no_local_passwords.py (12 test) — eski kodda 12/12 FAIL (to'g'ri sabablar bilan). backend/tests/user_factory.py (`ad_user()`); 10 ta test fayli `hashed_password="x"` o'rniga `**ad_user()` ga o'tkazildi (faqat py_compile; pg testlar hali ishga tushirilmadi).
- Qaror: avariya yo'li = `emergency-session` CLI (15 daq., faqat faol AD-admin, auditga yoziladi, rotatsiya muddatni uzaytirmaydi).
- Keyingi: 3-qadam (kodni olib tashlash), test_ad_users_pg/test_ad_auth/test_user_password_policy ni qisqartirish.

## 2026-11-23 — AUTH-01 (3-qadam): kod olib tashlandi
- Olib tashlandi: core/security.py parol heshi, auth.py mahalliy login va create_initial_admin, users.py create_user/convert_user_to_ad/reset_user_password, routerlar (POST /users, convert-to-ad, reset-password), schemas (UserCreate, PasswordReset, ConvertToAd), User.hashed_password (model), passlib/bcrypt (requirements), CLI create-admin/user-convert-to-ad.
- Yangi: auth.issue_emergency_session (15 daq., audit), next_refresh_expiry (qisqa seans uzaymaydi), create_first_ad_admin; CLI `emergency-session --admin`, `create-ad-admin`.
- Testlar: test_auth01 12/12 yashil; "not pg" 780 o'tdi, 1 FAIL = test_schema_drift (schema.sql/migratsiya 4-qadamda). Bugungi oldingi ishdan 2 ta eski test tuzatildi (test_gtk upsert 4 ta so'rov, test_fixall_units pace_km). test_user_password_policy.py o'chirildi; test_ad_auth/test_ad_users_pg qisqartirildi.
- DEPLOY QILMANG: frontend admin sahifasi hali o'chirilgan endpointlarni chaqiradi (5-qadam), migratsiya yozilmagan (4-qadam).

## 2026-11-23 — AUTH-01 (4-qadam): migratsiya 0042 + schema.sql
- Migratsiya `0042_auth01_no_local_passwords`: `users.hashed_password` olib tashlanadi; CHECK `auth_source='ad'`, `ad_username IS NOT NULL`; mahalliy foydalanuvchi bo'lsa RAISE bilan rad etadi (tekshirildi, versiya 0041 da qoldi). `postgres/schema.sql` moslandi; test_asset_p6_audit head 0042 ga yangilandi.
- Tekshirildi (vaqtiga `pg_rehearse`, jonli zaxira nusxasi, keyin to'liq bo'sh `clean` baza): up/down/up (3 foydalanuvchi saqlandi); to'liq backend to'plami `clean` bazada 886 passed. Jonli nusxada 21 test yiqildi: 7 tasi jonli ma'lumot bilan to'qnashuv (gps_analytics, wagon_mileage*, scales_insights, wagon_projection_gate), qolgani quyidagilar bilan tuzatildi.
- Kodda topilgan va tuzatilgan xato (menda bugun): kilometr hisobi bo'lmagan, limitdan oshgan texnika jadvalda «upcoming» bo'lib qolardi → endi «overdue» (maintenance.py). Eski ТО pg testlari 200 km/sutka standart taxminga tayangan edi → tests/pace_factory.py (`seed_pace`). test_maintenance_reschedule_pg oy chegarasiga bog'liq xato (today+9 kun) tuzatildi.

## 2026-11-23 — AUTH-01 (5-qadam): frontend tozalandi
- app/dashboard/admin/users/page.tsx: «Аварийная локальная запись», «Сбросить пароль», «Перевести на вход через домен» bloklari va «Локальный» belgisi olib tashlandi; lib/api.ts: users.create/convertToAd/resetPassword va UserCreate olib tashlandi; auth_source faqat "ad".
- tsc 0 xato, eslint toza, unit 180/180. `npm run build` docker build ichida deploy paytida ishga tushadi (hali deploy qilinmadi).

## 2026-11-23 - Vagon probeg dvigateli: ledger churn tuzatildi
- Topildi (jonli, o'qish): GTK sync har siklda IntegrityError (uq_wagon_mileage_ledger_idempotency) bilan yiqilardi; ledger 4265 -> 64442 qator (63451 superseded), soatiga 1-3 ming. Sabab: input_hash ichidagi diagnostik odometr nomzodi (369.0 / 369.908) sikllar orasida tebranadi; eski holatga qaytganda unique kalit to'qnashadi va butun run to'xtaydi.
- Tuzatish: wagon_mileage_run.py - same_outcome (km/sinf/davr/lokomotiv bir xil bo'lsa yangi qator yozilmaydi), superseded kalit bilan to'qnashganda qayta faollashtiriladi. tests/test_wagon_mileage_churn.py (3). Toza bazada 889 passed. Jonli deploy hali qilinmagan; 63k eski superseded qatorni tozalash alohida qaror.

- Tuzatish (aniqlashtirish): 63k superseded qatorning aksari xato emas, dvigatelning o'zi - ochiq a'zolik har siklda uzayadi va eski qisqa qator superseded bo'ladi (faqat 196 tasi aynan bir xil natija edi). Haqiqiy xato - unique kalit to'qnashuvi (tuzatildi, jonli deploy qilindi, 20+ daqiqa IntegrityError yo'q). O'sishni cheklash uchun yangi CLI: wagon-ledger-purge --older-than-days 14 [--apply] (dry-run standart; services/wagon_ledger_retention.py, test_wagon_ledger_retention_pg.py). Toza bazada 890 passed.

## 2026-11-23 - DATA-05: 'bugun' Toshkent vaqti bo'yicha
- Yangi: app/core/timeutil.py (today_local, LOCAL_TZ = UTC+5). 8 ta modulda 19 ta date.today() almashtirildi (maintenance, maintenance_lifecycle, maintenance_obligations, dashboard, analytics, asset_passport, scales router, ml). maintenance_obligations kunlik guruhlash SQL'da Toshkent kuniga o'tdi (_local_day, literal zona - bog'langan parametr GROUP BY'ni buzardi). avg_daily_mileage ham.
- Test: tests/test_today_tashkent.py (4, shu jumladan app/ da date.today() yo'qligini tekshiruvchi). Toza bazada 894 passed.
- Ochiq (kichik): repositories/dashboard.py oy-oxiri ::date (UTC), tmc.py server_default CURRENT_DATE (baza vaqt zonasi). Deploy qilinmagan.

## 2026-11-23 - CODEX: AUTH-06, INJ-04, CONF-04 + DATA-05 qoldig'i
- AUTH-06: config api_docs_enabled standarti False.
- INJ-04: extra=forbid - UserUpdate, AdUserCreate, LoginRequest, MaintenanceSettingsUpdate/BaselineUpsert/PlanBlock/Waive/FromForecast/PlanUpdate/DisruptionCreate (frontend maydonlari api.ts bilan solishtirildi). Qolgan ~44 ta so'rov sxemasi hali jimgina ortiqcha maydonni tashlaydi (frontend yuklarini tekshirmasdan rad etish xavfli).
- CONF-04: bazaviy image'lar ishlayotgan versiyaga mahkamlandi: python 3.12.16-slim, node 22.23.4-alpine, postgres 16.15-alpine, caddy 2.11.7-alpine. pip-audit/npm audit hali ishga tushirilmadi.
- DATA-05: repositories/dashboard.py oy-oxiri ::date Toshkent bo'yicha. Qoldi: tmc.py doc_date server_default CURRENT_DATE (migratsiya talab qiladi).
- Toza bazada 905 passed. Deploy qilinmagan.
- CONF-04 (npm audit): package.json overrides next->postcss 8.5.30 (high zaiflik yopildi; tsc, 178 unit va docker frontend build o'tdi). Qoldi: next@15.5.28 moderate (GHSA-7qx7, f3mh, pc..): 15.5 tarmog'ida tuzatish yo'q, faqat 16 preview. pip-audit o'rnatilmagan, ishga tushirilmadi.

## 2026-11-23 — CONF-01: git tarixi sirlar uchun skanerlandi (gitleaks v8.21.2, 237 commit, --redact)
- HEAD toza. Tarixda: `local-backups/server-copy.env.local` (POSTGRES_PASSWORD, JWT_SECRET, WIALON_INGEST_TOKEN, WIALON_TOKEN; 7 commit, 10-23…11-10); eski Supabase anon JWT (HEAD da yo'q); GTK saqlangan sahifalaridagi Google kalit (bizniki emas). Repo GitHub'ga yuborilgan.
- Qilindi: docs/SECRETS_ROTATION.md (almashtirish tartibi), .gitignore (local-backups/, *.env.local, server-copy*). Sirlar almashtirilmadi (foydalanuvchi bajaradi); tarixni qayta yozish bajarilmadi.

## 2026-11-23 — O'lik fayllar karantinga ko'chirildi (o'chirilmadi)
- `_QUARANTINE_olik_fayllar/`: ildizdagi requirements.txt, alembic.ini, p03_...dump; scripts/ dagi 6 ta eski yordamchi; handlers/_i18n.py. README.txt ichida asl joylari. Tekshirildi: backend "not pg" testlari, compose config, tsc. Bir hafta kuzatib, keyin papkani o'chirish mumkin.

## 2026-11-24 — ЖДЦ-1 ПТОВ oxirgi ta'mir sanalari bazaga kiritildi
- Manba: docs/templates/вагон/ЖДЦ-1 ПТОВ готов.xlsx (529 vagon-samosval). Kiritilgan: 522 ta `fixed_assets.last_maint_date` (inv_number bo'yicha, faqat bo'sh maydonlar), ro'yxat: docs/imports/zhdc1_ptov_last_repair_2026-11-24.csv. Hujjat: docs/audit/13_ZHDC1_PTOV_XLSX_REVIEW.md.
- O'tkazib yuborildi: 5 ta bo'sh sana, 2 ta shubhali (inv 38220 -> 07.10.2023; 38531 -> 12.11.2016) — foydalanuvchi roziligi bilan.
- Tartib: zaxira backups/pre_ptov_import_20261124_1419.dump -> quruq yurish (522/522 mos, 0 takror) -> bitta tranzaksiyada yozish (522 bo'lmasa bekor) -> tekshirish: 522 vagon, hammasi ЖДЦ-1, boshqa turlarga tegilmadi.

## 2026-11-24 — ЖДЦ-2 ВРП oxirgi profilaktik ta'mir sanalari bazaga kiritildi
- Manba: docs/templates/вагон/ЖДЦ-2 ВРП готов.xlsx. Kiritildi: 306 ta `fixed_assets.last_maint_date` (ЖДЦ-2 ning hamma vagonlari): 304 ta inv_number bo'yicha + 38649 inventar raqamli ikki alohida vagon zavod raqami bo'yicha (18468 -> 2026-09-15, 18497 -> 2026-08-25). Ro'yxat: docs/imports/zhdc2_vrp_*.csv.
- O'tkazib yuborildi: bazada yo'q 53 qator (30 xopper-dozator, 23 vagon-samosval) va 38547 (13.05.2027, kelajak sanasi).
- Zaxira: backups/pre_vrp2_import_20261124_1427.dump. Tartib: quruq yurish -> bitta tranzaksiya (304/1/1 bo'lmasa bekor) -> tekshirish.

## 2026-11-24 — «Миграция данных»: jurnal, ko'rish/tahrirlash/qaytarish (Справочники)
- Backend: models/data_migration.py, migratsiya 0043_data_migration_journal (data_migration_batches/items + ruxsatlar data_migration.view/manage: admin+operator ko'radi va boshqaradi, management faqat ko'radi, master yo'q), schema.sql, services/data_migration.py (list/update/revert, "boshqa joyda o'zgargan bo'lsa 409, ustiga yozilmaydi"), services/data_migration_import.py + CLI `data-migration-import` (--manifest, --record-only, --apply; dry-run standart), routers/data_migration.py (/api/v1/data-migrations).
- Frontend: app/dashboard/directories/migration/page.tsx, Справочники kartochkasi, lib/api.ts (dataMigrations).
- Mavjud 828 ta kiritilgan sana (ЖДЦ-1 522 + ЖДЦ-2 306) docs/imports/*_journal.csv + manifest.json orqali jurnalga yoziladi (--record-only: bazadagi qiymatga tegilmaydi). Jonli nusxada mashq qilindi (dry-run 522/306, apply, tahrir, qaytarish, audit).
- Tekshirildi: toza bazada 918 test, migratsiya up/down/up, tsc/eslint, docker build. Deploy va jonli jurnalga yozish hali qilinmagan.

## 2026-11-24 — Vagon ta'mir me'yorlari (norma): jadval, import, sahifa
- Qarorlar (foydalanuvchi): 2025 varaq (bo'lmasa yagona mavjud varaq: ДР 6ВС-60, ДР/КР platforma = «2023»); me'yor uchastkaga emas, ta'mir turiga va vagon turiga bog'lanadi. Vagon kapital ta'miri ish turi = **КРВ** (КР lokomotivlar uchun).
- Backend: models/repair_norms.py, migratsiya 0044_repair_norm_items (yangi jadval, ruxsatlar inventory.*), schema.sql, services/repair_norms.py (ko'rish/qo'shish/tahrir/o'chirish, import: dry-run, bir to'plamni ikki marta yuklashni rad etadi, miqdorda raqam bo'lmasa butun yuklash to'xtaydi), routers/repair_norms.py (/api/v1/repair-norms), CLI `repair-norms-import --manifest [--apply]`.
- Ma'lumot: docs/imports/norms/*.csv (8 fayl, 1 238 qator, 67 muqobil «при замене»). Imzo qatorlari (shaxs ismlari/lavozimlar, jami 25 qator, ulardan 3 tasi miqdor ustuniga tushgan) chiqarildi.
- Frontend: Справочники → «Нормы расхода на ремонт» (app/dashboard/directories/repair-norms/page.tsx).
- Tekshirildi: toza bazada 928 test, migratsiya up/down/up, jonli nusxada mashq (dry-run 8 to'plam/1238/0 xato, apply, ikkinchi yuklash rad etildi, tahrir, o'chirish), tsc/eslint, docker build. Deploy va jonli import hali qilinmagan.

## 2026-11-24 — Teplovoz papkasi: me'yorlar (norma) va oxirgi ta'mir sanalari
- Backend: migratsiya 0045_repair_norm_groups (norm_group, group_name, basis, section 'lubricants'), services/repair_norms.py v2, schemas, router (norm_group parametri), CLI repair-norms-import. Testlar: test_repair_norms_pg.py (+1), head testi 0045.
- Ma'lumot: docs/imports/norms/loco/*.csv + manifest.json (KR va TR-3 "TEM2/TEM18/TEM18DM" 1763/1761 qator, 85 agregat guruhi; TR-3 2TE116 295; TR-1/TO-3/TO-2 oylik asos 262/149/108). Oxirgi ta'mir sanalari: docs/imports/loco_last_repairs_journal.csv (35 qator) + loco_manifest.json.
- Frontend: repair-norms sahifasi (Uzel ustuni, GSM bo'limi, asos yorlig'i), lib/api.ts.
- Tekshirildi: toza bazada 929 test o'tdi; jonli NUSXADA mashq: dry-run 0 xato, apply (35 sana, 1238 + 4338 qator), qayta yuklash rad etildi; tsc toza. Jonli bazaga YOZILMAGAN, GSM fayli yuklanmagan.
- Keyingi qadam: foydalanuvchi deploy + import buyruqlarini ishga tushiradi; GSM varag'i (2025 yoki 2027) haqida qaror.

## 2026-11-25 — Muhandislar uchun to'liq Excel shablon
- Fayl: docs/templates/shablon_dlya_inzhenerov.xlsx (12 varaq: boshlanish/yo'riqnoma, 1, 1b, 2, 3, 4, 5, 6a, 6b, 7, 8, spravochnik). Dropdown, sana/son tekshiruvi, ranglar, misol qatori (2-sarlavha, 3-misol, 4-qatordan ma'lumot).
- Yig'ish skripti scratchpad'da (exceljs scratchpad'ga o'rnatildi, loyihaga emas). Ma'lumot: jonli bazadan faqat o'qish.
- Tekshirilmadi: Excel'da ochib ko'rish; import yozilmagan (to'ldirilgan fayl kelgach, quruq yurish -> zaxira -> yozish). 6a/6b uchun ta'mir turi bo'yicha sana saqlash jadvali kerak (sxema o'zgarishi, ruxsat so'raladi).

## 2026-11-25 — QA: jonli nusxada rol/endpoint tekshiruvi
- Vaqtinchalik pg_qa (jonli dump nusxasi) + lokal API; test foydalanuvchilar (admin/operator/master/management) faqat nusxada. Nusxa va dump o'chirildi.
- Natija: ~65 GET endpoint x 5 rol: 5xx yo'q, tokensiz hammasi 401. Yozuv endpointlar (50) x rol: master/management hech birini yoza olmaydi. Master faqat o'z uchastkasi (573/1075), boshqa uchastka 404.
- Topildi: POST /gtk/sync xato yo'lida 500 ("A transaction is already begun", services/gtk.py _write_run); audit export.csv 12 s; 2 ta eslint ogohlantirish; JONLI bazada migratsiya jurnali 828 ta element "reverted" va last_maint_date=0.
- Tekshirilmadi: brauzer UI, haqiqiy AD kirish, yuklama.

## 2026-11-25 — QA topilmalari tuzatildi
- services/gtk.py: xato yo'lida ochiq tranzaksiya bo'lsa rollback (500 o'rniga run yoziladi); test: tests/test_gtk_sync_failure_pg.py (tuzatishsiz yiqiladi, bilan o'tadi); test_gtk.py soxta bazasiga in_transaction/rollback.
- services/data_migration_import.py: to'liq qaytarilgan (reverted) partiyani qayta yuklash mumkin (eski partiya "[отменён id]" nomi bilan tarix sifatida qoladi); applied elementi bor partiya baribir rad etiladi. Test qo'shildi.
- ESLint: 2 ogohlantirish — niyatli bog'liqlik, sabab izohi bilan o'chirildi. tsc/eslint toza.
- Tekshirildi: toza bazada 931 test o'tdi. Deploy va jonli qayta yuklash foydalanuvchi tomonidan, hali qilinmagan. HSTS va audit export (100k bilan cheklangan) o'zgartirilmadi.

## 2026-11-25 — DEMO nusxa (/demo/) infratuzilmasi
- docker-compose.demo.yml (backend-demo: bir xil image, baza toir_demo, cookie yo'li /demo/api/v1/auth; frontend-demo: basePath /demo), Caddyfile (/demo/api|ws -> backend-demo, /demo -> frontend-demo; caddy validate: Valid), docs/DEMO.md (qurish + o'chirish prompti).
- Kod: settings.refresh_cookie_path (default o'zgarmagan), lib/base-path.ts, next.config basePath (bo'sh = asosiy sayt), Dockerfile ARG, session-hint cookie yo'li, xom <a href> havolalar, WebSocket yo'li /demo/ws; test api-base.
- Tekshirildi: 931 backend test, 178 frontend unit test, tsc/eslint, basePath=/demo bilan next build, compose config (soxta env bilan), caddy validate. Demo konteynerlar ishga tushirilmagan; .env/.env.demo ochilmadi.
- Keyingi qadam: foydalanuvchi deploy; keyin demo-seed (demo ma'lumot, faqat toir_demo ga).

## 2026-11-25 — Demo ma'lumot (demo-seed)
- backend/app/services/demo_seed.py + CLI `demo-seed`: faqat baza nomi toir_demo bo'lsa ishlaydi, ikkinchi marta rad etadi. Qo'shadi: 16 xodim, 110 nomenklatura, 219 norma/shablon, 93 qadam, 115 naryad (barcha holat/tur), 81 TMC hujjat, jurnal, 210 baseline (35 teplovoz), 9 to'siq, 540 tayyorlik snapshoti, 14 AI-insight; КР-2 ish turi; 20 texnika holati repair/maintenance.
- Tekshirildi: yengil nusxada (og'ir jadvallarsiz) seed, API orqali ~65 GET endpoint x 5 rol: 5xx yo'q, sahifalar to'la; himoya testi. Haqiqiy toir_demo da hali ishga tushirilmagan.

## 2026-11-25 — Demo ma'lumot v2 (katta, muammoli holatlar bilan)
- demo_seed.py qayta yozildi: 240 kun, ~727 naryad, ~12% muammoli (kech kirgan, vaqt oshgan, TMC ortiqcha sarf, avariya, takroriy rad, inson omili: noto'g'ri TMC / yopilmagan / hujjatsiz), ~145 AI-insight (topilmalar, bashorat, muddati o'tgan TO, ijobiy), 31 to'siq, 240 kunlik tayyorlik trendi (81%->93%), aktivlar sog'lig'i. Yangi: `demo-seed --reset` (faqat [ДЕМО] belgili qatorlarni o'chirib qayta yozadi; faqat toir_demo).
- Tekshirildi: toir_demo ning yengil nusxasida reset+seed (o'chirilgan = yozilgan sonlar mos), section_efficiency tejam musbat (10-13%), GET matritsa x 5 rol: 5xx yo'q, guard test. Haqiqiy toir_demo da va brauzerda tekshirilmagan.

## 2026-11-25 — Tezlik, zoom, format, AI-analitika, 10 hisobot
- Sekinlik sababi: postgres mem_limit 512m (baza 3.6 GB x2 demo) va backend 1 GB chegarada (978/1024 MiB). docker-compose.yml: postgres 3g + shared_buffers 768MB, backend 2g (default). Qayta yaratish kerak.
- Yangi: lib/format.ts (foiz 2, pul 3 compact, oddiy 1 raqam), components/ui/chart-zoom.tsx (+/-/←/→/⟲), dashboard 12 oy + zoom; analytics sahifasi qayta dizayn (AiBlock, StatCard, api.mlInsights); reports: 13 ta kartochka (10 yangi); gps/scales/maintenance/tmc foizlari fmtPercent.
- Tekshirildi: tsc, eslint, test:unit 182 pass, next build, dashboard backend testlari. Brauzerda ko'rilmagan; postgres yangi sozlama bilan ishga tushirilmagan; backend MONTHS=12 jonli sinalmagan.

## 2026-11-26 — Tizim nomi «НейроТОиР»
- STTB / «Система ТО» / «ТОИР» / «TOIR» (UI matnlari) -> «НейроТОиР»: login, sidebar, sahifa sarlavhasi, favicon (НТ), GPS/aktivlar/ТО matnlari, API sarlavhasi (docs). Ichki kalitlar (toir_session_hint, localStorage, source qiymatlari) o'zgarmagan. Tekshirildi: tsc, test:unit; brauzerda ko'rilmagan.

## 2026-11-26 — ИИ-Аналитика: запчасти и склад (A+B)
- Backend: /analytics/repair-forecast, parts-demand, parts-consumption, stock-risk; yangi jadvallar stock_balances, supplier_terms, purchase_orders (alembic 0046); CLI stock-import (1C xlsx/csv, dry-run default); /stock/import, /supplier-terms, /purchase-orders; demo-seed (sklad, muddatlar, zakazlar) va reset; docs/PARTS_ANALYTICS_API.md, docs/templates/README_1C.md + csv shablonlar.
- Frontend: «Запчасти и ремонты: прогноз» bo'limi (4 kartochka), lib/parts-analytics.ts (+test). «AI-аналитика» -> «ИИ-Аналитика».
- Tekshirildi: tsc, eslint, test:unit, next build; backend: 34 yangi test + to'liq suite toza bazada 964 pass / 2 fail (gps_analytics_pg, maintenance_reschedule_pg: baseline bilan solishtirilmagan). Brauzerda, haqiqiy 1C faylida, e2e t18 ishga tushirilmagan.

## 2026-11-26 — Yordamchi: «Помощник» + yangi belgi
- «AI yordamchi» -> «Помощник» (tugma, sarlavha, tooltip), «Online» -> «На связи»; yangi AssistantMark (neyron shar: yadro, uchqun, orbitada aylanuvchi tugunlar; matnsiz); menyu: ИИ-Аналитика = Sparkles, ИИ-ТО и ремонты = Brain. tsc/eslint toza, brauzerda ko'rilmagan.

## 2026-11-27 — Data migratsiya: 1C ведомость (sklad)
- stock_import.py: 1C «Ведомость по партиям товаров» formati qo'shildi (is_party_ledger, parse_party_ledger): partiya qatorlari yig'iladi, sana «Период» dan, artikul nomdan (oxirgi vergul), manfiy qoldiq xato sifatida. Odatdagi stock-import yo'li o'zgarmagan.
- Tekshirildi: real fayl (960 nomenklatura, 13.11.2026, 1 manfiy qoldiq), tests/test_stock_party_ledger.py (3) + test_stock_import.py (7) = 10 pass.
- Ochiq: asosiy bazada nomenklatura 0 ta (toir_local), shuning uchun moslashtirish ishlamaydi; nomenklatura katalogini yaratish qarori kerak. Vagon sanalari qarori hali yo'q (DATA_MIGRATION_ANALYSIS_2026-11-27.md). Prod ga hech narsa yozilmadi.
- nomenclature_import.py + CLI `nomenclature-import --file … --department … [--apply]`: 1C ведомостдан katalog (artikul -> code, nomi tozalanadi, idempotent). Tekshirildi (bo'sh toza sxema, disposable): dry-run 960, apply 960, qayta ishga tushirish 0; stock-import dry-run 960 moslashdi, apply 960, qoldiq yig'indisi 185 082,696 (parser bilan mos). Testlar: 11 pass.
- Hali: prod/demo ga yozilmagan; vagon sanalari qarori kutilmoqda.

## 2026-12-02 — Demo to'liq o'chirildi
- Zaxira: asosiy toir_local (backup_main_20261202.dump, 657 yozuv) va demo arxiv (archive_demo_20261202.dump) — GitHub\back\TOIR_paket da, tekshirildi (pg_restore --list).
- O'chirildi: backend-demo va frontend-demo konteynerlari, toir-frontend-demo image, toir_demo bazasi, Caddy'dagi /demo bloki (validate: Valid, reload qilindi), docker-compose.demo.yml, .env.demo, docs/DEMO.md, services/demo_seed.py, tests/test_demo_seed_guard.py, cli demo-seed buyrug'i.
- Saqlab qolindi: base-path, refresh_cookie_path, docker-compose postgres sozlamalari, nomenklatura/stock import, backend/scripts/seed_demo.py (eski e2e yordamchi).
- Tekshirildi: Caddy validate, asosiy sayt login 200, toir_local ma'lumoti sonlari o'zgarmagan, pytest 32 pass.

## 2026-12-02 — Интервалы ТО: понятная ошибка удаления
- Удаление интервала, используемого в плане ТО, даёт 409; теперь показывается понятный русский текст с подсказкой отключить интервал (статус «Активен»). Серверная проверка и защита данных не изменены. tsc/eslint: проверено. Браузер: не проверено.
## 2026-12-02 — «test» interval o'chirildi (prod-like toir_local)
- Oldin: 229 ta reja (hammasi scheduled, nariad yo'q), baseline 0. Zaxira: GitHub\back\TOIR_paket\test_interval_plan_backup.csv va test_interval_backup.csv.
- Tranzaksiyada o'chirildi: 229 reja + 1 interval. Tekshirildi: interval 0, reja 0 (boshqa reja yo'q).

## 2026-12-02 — Инв. номер: единый формат отображения
- lib/asset-label.ts (assetInline: «Название · Инв. № N») и components/fixed-assets/asset-title.tsx (AssetTitle: название + «Инв. № N» под ним, как в Справочнике ОС). Применено: наряды (список, просмотр, создание), GPS заголовок/панель, ОС GTK и Wialon (привязка), аналитика (прогноз). tsc/eslint/test:unit: проверено; браузер: не проверено.
## 2026-12-02 — Инв. номер: формат во всей системе (второй проход)
- Оставшиеся места переведены: GPS (заголовки, панель, метки карты), вагоны, локомотив, ГГМ/карта (Google и OSM попапы: название + «Инв. № »), аналитика, ТО (средний пробег: одна колонка «Наименование / Номер»), отчёты (реестр), интервалы/конфликты, подсказки наряда, Wialon. tsc, eslint, test:unit 191 pass, next build — проверено. Браузер — нет.
## 2026-12-02 — Инв. номер: последний проход (vagon/tarix sarlavhalari)
- scales/wagon va map/history sarlavhalari: «Название · Инв. № …». tsc, eslint, test:unit (191), next build — proverka qilindi.
## 2026-12-02 — GPS vagonlar va весы: inv-only qatorlar
- gps/wagons: ro'yxat havolasi «Название / Инв. №» (AssetTitle). scales/train: vagon nomi + Инв. №; lokomotiv «Название · Инв. №». tsc, eslint, next build: proverka qilindi. Brauzer: yo'q.
## 2026-12-02 — Инв. номер: qolgan «faqat raqam» joylar
- Import oldindan ko'rish jadvali, migratsiya, GPS (vagon havolasi, lokomotiv), GTK, hisobot reestri, xarita vagon ro'yxati, Wialon bog'lanish, vagon tooltip'i, tasdiqlash oynasi: «Инв. № …» bilan. tsc, eslint, test:unit, next build: proverka qilindi. Brauzer: yo'q. Ataylab qoldirildi: tmc inv_no (TMC kodi, ОС emas), lokomotiv tartib raqami (весы ro'yxati).
## 2026-12-02 — Формы ОС: «Инв. №» вместо «Инвентарный номер»
- Форма ОС (поле и создание), import-сообщения, фильтр, Wialon создание ОС, конфликты, ГТК (шапка и ошибка), реестр. ТМЦ-формы (TmcModal, табель ТМЦ) не менялись — это не ОС. tsc, eslint, test:unit 191, next build — проверено. Браузер — нет.
## 2026-12-02 — Весы (/dashboard/scales): вагоны и локомотивы в формате «Название / Инв. №»
- lib/scales-view: wagonTitle(), wagonLabel() -> «Название · Инв. № N» (test 8 pass). WagonLedger: вагон в таблицах — две строки (название + Инв. №); локомотив — «Инв. № …».
- backend scales_insights: label топ-вагонов/локомотивов = «Инв. № N» (тест test_scales_insights обновлён; pg-тест НЕ запускался).
- tsc, eslint, test:unit 191, next build — проверено. Браузер — нет.
## 2026-12-02 — Весы: вагон = Наименование ОС / Инв. №
- Бэкенд: в выборках вагонов (поездки, итоги) и топ-вагонов добавлен asset_name (то же «Наименование», что в Справочнике ОС: fixed_asset_name_expression); GTK-имя — только для не привязанных вагонов. top_wagons: asset_name, inv_number.
- Фронт: вагон = ОС-наименование / Инв. №; топ-вагоны — «Название · Инв. № …».
- Проверено: backend pytest 969 passed (PostgreSQL 16, чистая миграция до 0046); tsc, eslint, test:unit, next build. Браузер — нет. Тест GTK-контракта: текст «Инвентарный номер уже занят» возвращён.
- Весы: wagonTitle() endi asset_name (ОС Наименование) ni ishlatadi; oldin GTK nomi qolgan edi (tuzatildi). tsc, eslint, test, build — proverka qilindi.
## 2026-12-02 — Темы оформления: оставлены Полночь, Аметист, Графит, Рассвет, Сакура; убраны Арктика, Океан, Изумруд (components/theme-switcher.tsx, lib/providers.tsx). CSS убранных тем в globals.css не трогали. tsc, eslint, test:unit, build — проверено.
## 2026-12-02 — Tozalash (tasdiqlangan)
- O'chirildi: _QUARANTINE_olik_fayllar, reports/, Caddyfile.backup. p03 dump (karantin ichida, git'da yo'q) backups/manual/ ga saqlandi. backups/: auto-dumplar 30 dan 10 tagacha qisqartirildi.
- CSS: ocean va emerald mavzu bloklari olib tashlandi (light saqlandi, standart).
- Frontend: ishlatilmagan eksportlar (AiSectionSkeleton, KpiCard, AssetTypeChip, NoData, WorkOrderListFilters, LOW_CONFIDENCE, confidenceColor, flagHint, basisHint, toneColor) olib tashlandi. lib/api.ts: 23 ta ishlatilmagan metod olib tashlandi; 5 tasi (reports.list, reports.downloadCsv, workOrders.normCheck, assistant.status, assistant.help) ishlatilayotgani aniqlanib HEAD dan tiklandi.
- Backend: ishlatilmagan funksiyalar olib tashlandi (list_changes, stored_day_distances, gtk_days, get_locomotive_mileage_checkpoints, find_assets_by_name, list_wialon_assets, upsert_scheduled_plan, parse_locale, SourceAdapter); ularga tegishli 2 ta test va mock patchlar tozalandi. mileage_attribution.py qoldirildi (cutover uchun).
- Tekshirildi: backend pytest 967 passed (PostgreSQL, toza migratsiya); pyflakes toza; tsc, eslint, test:unit 191, next build — OK. Brauzer: yo'q.

## 2026-12-03 — Vesy: serverdan o'qish (scales-reader), Windows kollektorsiz
- Yangi: `scripts/scales_reader/` (reader.py, Dockerfile, tests/, README.md), compose servisi `scales-reader` (profile `scales-reader`, standart o'chiq), volume'lar `scales93/97` (SMB1, dockerd mount), `.env.example` ga `SCALES_SMB_USER/PASS`.
- Tekshirildi: unit testlar 16 OK; haqiqiy .mdb (93: 285 MB, 97: 420 MB) mdbtools bilan o'qildi; DB bilan maydon-ma'noda solishtirildi (sostavlar 0 farq, vagonlarda faqat 6 ta haqiqiy tuzatish); servis ishga tushirildi, 2-o'tishda `changed 0/0`.
- Ma'lum: birinchi yuborishda backend xeshi yaxlitlanmagan float'dan hisoblagani uchun ~4400 sostav "changed" bo'ldi (ma'lumot bir xil, qayta moslashtirish bo'ldi). Windows kollektori bilan bir vaqtda ishlatma (xesh farqi tufayli qayta-qayta yangilanadi).
- Tekshirilmadi: tarozi faol yozayotgan paytda uzoq muddatli barqarorlik; PC o'chganda avtomatik tiklanish; konteyner qayta ishga tushganda CIFS qayta ulanishi.
- Tuzatish (shu kuni): backend sostavi noma'lum vagonni SAQLAMAYDI (orphan). Reader endi vagonni faqat o'z sostavi qabul qilingandan keyin 'yuborildi' deb eslaydi (held back), backend orphan desa ham eslamaydi. Testlar 18 OK; holat tozalandi, qayta yuborishda changed 0/0, 97 da 14 vagon keyin qabul qilindi.
- Ma'lum: tarozida o'chirilgan sostavlarning vagonlari (93: 285, 97: 241) doimiy 'held back', yo'qotish emas (backend ularni avval ham saqlamagan).

## 2026-12-03 — Zaxira: saqlash 6 kun, dump hajmi tahlili
- O'zgardi: `docker-compose.yml` da `BACKUP_RETENTION_DAYS` standarti 14 -> 6 (`.env` da kalit yo'q); faqat `backup` konteyneri qayta yaratildi.
- O'lchandi (gzip, jadval bo'yicha dump): `mileage_calculation_runs` 1,69 GB (dump'ning ~66%, 8 daqiqa), qolgan hamma jadval birga ~1,0 GB. Sabab: `input_watermark.reading_ids` (447 320 UUID, har run ~1,2 MB, kuniga 100-250 run); kodda faqat yoziladi (`wagon_mileage_run.py:571`), hech qayerda o'qilmaydi; foydalanilgan o'qishlar `mileage_calculation_inputs` da alohida bor.
- Taklif (tasdiq kutilmoqda, hech narsa o'zgartirilmagan): `reading_ids` o'rniga `reading_count` + sha256; eski runlardan `reading_ids` ni olib tashlash; VACUUM FULL ixtiyoriy. Kutilgan dump ~0,9 GB.

## 2026-12-03 — dump hajmini qisqartirish (1–4 qadam bajarildi)
- Sabab: `mileage_calculation_runs.input_watermark.reading_ids` (~1,2 MB/run, run har 6–10 min) → jadval 2,6 GB, dump 2,67 GB.
- Kod: `backend/app/services/wagon_mileage_run.py` — `_reading_ids_fingerprint()` (reading_count, sha256, min/max) `reading_ids` o'rniga; test `tests/test_wagon_mileage_orchestration.py` (pytest konteynerda yo'q: funksiya imij ichida qo'lda tekshirildi, OK).
- Joylash: backend qayta qurildi (healthy); yangi run `completed`, watermark 349 bayt.
- Ma'lumot: 2218 eski run 100 tadan bo'lib tozalandi (`reading_ids` o'chirildi, `reading_count/min/max` + `reading_ids_pruned=true` qo'yildi); 7 ta qotib qolgan `running` run tegilmadi. Qaytarib bo'lmaydi — rollback: `backups/manual-before-reduce-20261203.dump` (2,67 GB, qo'lda, avtomatik o'chirilmaydi).
- `VACUUM FULL mileage_calculation_runs`: 2628 MB → 9,8 MB; baza 9,1 → 6,5 GB; yangi dump (o'lchandi) ≈ 1,01 GB.
- Qoldi: katta jadvallar audit_logs 1,5 GB, mileage_calculation_inputs 1,4 GB, wagon_mileage_ledger 1,1 GB, wialon_odometer_readings 0,8 GB. Tungi dump (21:00 UTC) hajmi NOT TESTED. Rollback nusxa kerak bo'lmasa qo'lda o'chirish mumkin.

## 2026-12-04 — import_docs tahlili va tayyor (staging) to'plam
- 27 hujjat o'qildi, DB bilan solishtirildi (hisobot: import_docs/_ANALIZ_HISOBOT.md, git'da ignor).
- `scripts/import_prep/{dump_docs,build_ready}.py` yozildi; chiqish `import_docs/_ready/` (ignor). DB ga yozilmadi.
- Tekshirilmadi: importerlar bilan dry-run, sxema o'zgarishlari (tasdiq kerak), ГСМ (jadval ustunlari siljigan, tayyor emas).

## 2026-12-04 — Lokomotiv TMC normalari yuklandi
- Yangi ish turlariga (КР-2 ТЭМ, ТР-3 ТЭМ, ТР-3 2ТЭ116, ТР-1 ТЭМ, ТО-3 ТЭМ, ТО-2 ТЭМ) `repair-norms-import --apply` orqali 4338 qator yuklandi (1763+1761+295+262+149+108). bad_rows=0.
- Manba: docs/imports/norms/loco/ (manifest work_type_code yangi nomlarga almashtirildi, vaqtincha nusxa).
- Backup: /home/user/toir_before_loco_norms_20261204.sql. Qaytarish: repair_norm_items ni shu ish turlari bo'yicha o'chirish.
- Ma'lum manba xatolari o'zgartirilmadi: Кисть малярная, Двухмашинный агрегат, ТО-3 Шпилька, 2ТЭ116 bo'lim arifmetikasi; ТЭМ18 — ТЭМ2 normasi analogiya bilan.
- ПЭ2М/ПЭ2У va 2ТЭ116 (ТР-1/ТО) normalari hujjatda yo'q — yuklanmadi.

## 2026-12-04 — Vagon TMC normalari yuklandi
- ДР va КР: 2ВС-105, 6ВС-60, Платформа, Цистерна (8 to'plam, 1238 qator, bad_rows=0) `repair-norms-import --apply` bilan yangi ish turlariga yuklandi. Manba: docs/imports/norms/ (manifest kodlari "КРВ"→"КР <texnika>", "ДР"→"ДР <texnika>" ga almashtirildi).
- Backup: /home/user/toir_before_wagon_norms_20261204.sql (yuklashdan oldin, jadval bo'sh edi).
- Yuklanmadi: ВРП, ПТОВ (ТОВ), Хоппер — hujjat normalari bloklangan (hopper turi va ВРП/ТОВ asosi hal qilinmagan).

## 2026-12-04 — Ish turlari ТМЦ shablonlari (work_type_templates)
- repair_norm_items dan Справочник номенклатуры ga faqat aniq mos (harf-raqam bo'yicha normallashtirilgan nom + birlik bir xil) qatorlar shablonga qo'shildi: 196 qator = 49 pozitsiya × 4 bo'lim. Dublikat yo'q (work_type+department+nomenclature unikal).
- Shablon: ДР 6ВС-60 (1), ДР Цистерна (1), КР-2 ТЭМ (22), ТР-3 ТЭМ (22), ТР-3 2ТЭ116 (3). Miqdor = norma, note da manba qator raqami.
- Qo'shilmadi: muqobil qatorlar; oylik asosli normalar (ТР-1/ТО-2/ТО-3 ТЭМ); birligi mos kelmaganlar (Стекло триплекс кв.м≠шт, Пакетник к-т≠шт); "Кольцо 12Д49.128.69" ≠ "Кольцо 1-2 Д49.128.69" (shubhali).
- Qaytarish: DELETE FROM work_type_templates (jadval avval bo'sh edi).

## 2026-12-04 — Shablonlar to'liq qayta qurildi (hamma normalar)
- work_type_templates avvalgi 196 qator o'chirilib, barcha repair_norm_items (5576) asosida qayta yaratildi: 14 ish turi, jami ~5100 qator.
- Spravochnikda aniq (yoki ko'rib chiqilgan 6 juftlik: Кран 4301, Цилиндр тормозной 507Б, Подшипник 3611, Секция Р62, Компрессор КТ-6, Вкладыш упорный) mos va birligi bir xil → nomenclature_id bilan, 4 bo'limga alohida.
- Qolganlari → nom bo'yicha (name), department=NULL (hamma bo'limga ko'rinadi), norma birligi bilan.
- Bir ish turida bir xil nom+birlik — miqdorlar yig'ildi (turli tugunlar), note da pozitsiya raqamlari.
- Muqobil qatorlar alohida, note "МУҚОБИЛ". Oylik normalar note da belgilangan.
- Qaytarish: DELETE FROM work_type_templates.

## 2026-12-04 — Shablonlar qayta (sahifaga moslab)
- Sahifa /dashboard/directories/work-types shablonlarni limit=1000 bilan, ish turi filtrisiz yuklaydi → 4724 qator ko'rinmay qoldi, 4 bo'lim nusxasi esa dublikat bo'lib ko'rindi. Shablon faqat Справочник ТМЦ ga bog'langan pozitsiyalar bilan qayta qurildi: bitta qator (ish turi+pozitsiya), bo'lim: lokomotiv → Электровозное депо, vagon → Участок ВРП.
- To'liq normalar (5576 qator) repair_norm_items da qoladi.
- Frontend (page.tsx) o'zgartirilmadi: shablonlar va nomenklatura ro'yxati 1000 tadan kesiladi — nomenklatura combobox 3840 dan faqat 1000 tasini ko'rsatadi.

## 2026-12-04 — Shablonlar to'liq + sahifa tuzatildi
- work_type_templates qayta: har ish turi uchun hujjatdagi barcha normalar (spravochnikdagilar nomenclature_id bilan, bo'limsiz bir nusxa; qolgani name bilan; muqobillar "МУҚОБИЛ" izohi bilan). 
- app/dashboard/directories/work-types/page.tsx: fetchTemplates endi barcha sahifalarni o'qiydi (avval 1000 bilan kesilgan). Frontend qayta yig'ildi.

## 2026-12-04 — Hopper/ВРП/ПТОВ normalari, combobox, yakun
- fixed_asset_types ga 'hopper' (Хоппер-дозатор, amber) qo'shildi (repair_norm_items FK talab qildi).
- repair-norms-import: ДР/КР/ВРП Хоппер, ВРП 2ВС-105, ВРП 6ВС-60, ПТОВ 2ВС-105 (jami 744 qator, bad_rows=0). ПТОВ — norm_group "ЖДЦ-1: весь участок за месяц (не на 1 вагон)".
- Shablonlar shu ish turlari uchun qo'shildi → 5269 qator, 20 ish turi. Backup: /home/user/toir_before_hopper_vrp_20261204.sql.
- page.tsx: nomenklatura combobox hamma sahifani o'qiydi va name|code|unit bo'yicha bir martadan ko'rsatadi. Frontend qayta yig'ildi.
- Loko oxirgi ta'mir (04_baseline_ready.csv) dry-run: km yo'qligi uchun yozilmadi (hujjatda km yo'q, to'qimadik).
- Normasiz qolgan ish turlari: ПЭ2М/ПЭ2У (hammasi), 2ТЭ116 КР/ТР-1/ТО, ТО-1 ТЭМ — hujjat yo'q.

## 2026-12-04 — Справочник ТМЦ: bitta umumiy, unikal Код
- Foydalanuvchi qarori: spravochnik bo'limlar bo'yicha emas, hamma uchun bitta. 3 bo'lim nusxasi (2880 qator) o'chirildi; qoldi 960 qator (department_id = Электровозное депо, texnik ravishda — ustun NOT NULL). Backup: /home/user/toir_before_nomenclature_merge_20261204.sql.
- Kodsiz 36 qatorning (9 nom × 4) kodi nom oxiridagi 1C raqamidan tiklandi. Natija: 960 qator = 960 unikal kod.
- Migratsiya 0047_nomenclature_unique_code (+ model): code bo'yicha qisman unikal indeks. Baza 0047 ga ko'tarildi.
- Shablonlar: spravochnikka bog'langan 70 qator department_id=NULL (hamma bo'limga ko'rinadi), nomenclature_id bitta nusxaga ko'chirildi. Yetim yo'q.
- NOT DONE: department_id ni nullable qilish/olib tashlash (sxema va UI o'zgarishi) — hozircha formal ravishda bitta bo'limga bog'liq.

## 2026-12-04 — Naryad-zadaniya: shablon va vid rabota tuzatishlari
- Xato: texnikalar uchastkasi (ЖДЦ-1/2) bo'limsiz bo'lgani uchun forma shablon so'ramasdi. Tuzatildi: GET /work-orders/template-items department_id ixtiyoriy (None → faqat bo'limsiz shablonlar), tartib nom bo'yicha; forma har doim so'raydi (repairDraft.ts, lib/api.ts, routers/services/repositories work_orders).
- Xato: vid rabota ro'yxati faqat lokomotiv/vagon bo'yicha edi. Endi kod oxiridagi texnika nomi (ТЭМ, 2ТЭ116, ПЭ2М/ПЭ2У, 2ВС-105, 6ВС-60, Цистерна, Платформа, Хоппер) texnika `series`/asset_type bilan mos keladi (lib/work-order-defaults.ts, testlar qo'shildi, node 22 da 9/9). Noma'lum model (masalan "21") — butun tur ro'yxati. Tahrirlash oynasida ham filtr.
- Spravochnik umumiy bo'lgani uchun formalardagi "department_id === departmentId" nomenklatura filtri olib tashlandi (aks holda ЖДЦ/ВРП da bo'sh bo'lardi).
- TmcModal: qidiruv (nom/kod/izoh), 100 tadan sahifalash, "Удалить найденные" (faqat shu naryadda; shablon o'zgarmaydi).
- NOT TESTED: haqiqiy naryad yaratish (token yasash taqiqlandi), brauzerda ko'rish.

## 2026-12-04 — 1000 tadan kesilishi tuzatildi
- lib/api.ts: `listAll()` yordamchisi (barcha sahifalarni o'qiydi, id bo'yicha takrorlarni olib tashlaydi). Qo'llandi: naryadlar sahifasi (texnika, xodim, uchastka, vid rabota, nomenklatura, me'yorlar), analitika (texnika), vid rabota sahifasi (shablon, nomenklatura).
- Boshqa ~33 joyda `limit: 1000` qoldi (tegilmadi). Frontend qayta yig'ildi (tsc o'tdi). Brauzerda tekshirilmadi.

## 2026-12-04 — Intervallar qayta yaratildi (vid rabota bo'yicha)
- Eski 8 interval (КР/СР/ТО-1..3/ТР-1..3, km: 5000…1 600 000 — hujjatda yo'q, test) o'chirildi (reja/baseline/naryad yo'q edi). Zaxira: /home/user/toir_before_intervals_20261204.sql.
- Yangi 30 interval, har biri o'z vid rabotasiga bog'langan (code = vid rabota kodi). Manba: ППР 2019 (lokomotivlar), Norma_2027 "Interval remonta vagonov" (vagonlar; reja) + ППР 2019 chegarasi (tolerance_pct).
- Kodlash: interval_days = reja oralig'ining yuqori chegarasi, lead_days = (max−min) (oyna min dan ochiladi, ≤1000), tolerance_pct = ППР "не более" chegarasiga yetguncha (≤100), КР lokomotiv = faqat "не более" chegara; ТО-1 = 12 soat. km yo'q (hujjatda yo'q). rank: ТО-1<ТО-2<ТО-3<ТР-1<ТР-2<ТР-3<КР (vagon: ПТОВ<ВРП<ДР<КР).
- Sxema: migratsiya 0048 (maintenance_intervals.asset_model_ids uuid[] NULL) + `interval_applies()` (models/maintenance.py) — 5 joyda asset_type tekshiruvi o'rniga, ml.py SQL. Test qo'shildi, 71 o'tdi.
- Qamrab olinmadi: ТР-2 ПЭ2М/ПЭ2У ("3 или 1,5 года после ТР-3" — matn), ТО-3 ПЭ2М/ПЭ2У ("по техническому состоянию"), ВРП/ТО "xo'jalik" varianti (ruda varianti olindi), EL-1, 2016/2020/2013 hujjatlari. cli `seed-intervals` eski km intervallarni qayta yaratadi — ishlatmang.

## 2026-12-04 — Oxirgi ta'mir sanalari (kun bo'yicha) yuklandi
- maintenance-baseline-import endi interval kodini model bo'yicha ham tekshiradi (interval_applies). CSV (scratchpad baseline_days.csv): 04_baseline_ready (68) + 04b_baseline_blocked (2962); eski kodlar yangi interval kodlariga o'tkazildi (КР→КР-2 <texnika>, КРВ→КР, ВРП*→ВРП, ТОВ*→ПТОВ 2ВС-105; texnika modeli bo'yicha). km=0 (interval kunlik, km ishlatilmaydi).
- Dry-run: 3030 qator, 0 xato → --apply: asset_maintenance_baseline = 3030 (source=import).
- Yon ta'sir (reconcile_asset): dvigatel avtomatik 1839 ta maintenance_plan (scheduled) yaratdi — 1147 muddati o'tgan, 692 kelgusi. Qaytarish: DELETE FROM maintenance_plan (jadval avval bo'sh edi).
- Yuklanmadi: 04c_baseline_rejected (214: 150 ta inv tizimda yo'q, 28 kartotekada takror, sana yo'q/noto'g'ri) + 38956 inv ikki texnikaga mos (2 qator).

## 2026-12-04 — Adminlar admin roli bera oladi
- Foydalanuvchi so'rovi: `Admin role assignment is protected` (services/users.py) o'rniga adminlar boshqalarga admin roli bera olsin.
- O'zgarish: `admin_grant_allowed()` — admin roli faqat actor.role == "admin" bo'lsa beriladi (management va boshqalar uchun 403 qoladi). Router actor.role ni uzatadi. Adminni tushirish ("The admin role is protected") va oxirgi adminni himoyalash O'ZGARMADI. Test: tests/test_admin_grant_rule.py (2 o'tdi). Backend qayta yig'ildi.
- Rolni o'zgartirish odatdagi PATCH /users/{id} orqali, audit jurnaliga tushadi.
- NOT TESTED: haqiqiy PATCH (token yo'q); sahifada rol ro'yxatida "admin" tanlovi ko'rinishi (frontend alohida cheklashi mumkin).

## 2026-12-04 — worker.csv → Работники (employees)
- worker.csv (cp1251, ';', 5575 qator, УПЖТ kadrlari) → import_docs/_ready/employees_ready.csv (5166, UTF-8). Birlashtirish: tab_number unikal, shuning uchun takror tab raqamlarda faol yozuv (yoki eng so'nggi) qoldirildi; 409 ta o'tkazib yuborildi (309 ta — o'sha odam qayta ishga olingan, 100 ta — tab raqami boshqa odamga o'tgan): import_docs/_ready/employees_skipped_duplicates.csv.
- Yuklandi: 5166 xodim (2543 faol — hammasi; 2623 ishdan ketgan is_active=false). full_name=Fio, position=Prof, tab_number=Tab Num. Bog'lanish: Code Dep = sections.code (3102→ЖДЦ-1, 3103→ЖДЦ-2, 3104→ЖДЦ-3). Tizimda yo'q 12 kod (3100, 3101, 3105–3113, 3115) uchun УПЖТ ostida "Подразделение <kod>" bo'linmalari yaratildi (nomini foydalanuvchi keyin o'zgartiradi).
- Yuklanmadi (ustun yo'q): jins, tug'ilgan sana, razryad, ish staji, qabul/ko'chirish sanalari.
- 3 ta foydalanuvchi (Эркинов, Маназаров, Тулдибаев) FIO bo'yicha xodim bilan mos keldi.
- Qaytarish: DELETE FROM employees; DELETE FROM sections WHERE name LIKE 'Подразделение %'.

## 2026-12-04 — Parkka 51 texnika qo'shildi + ularning ta'mir sanalari
- 02_fleet_additions_ready.csv dan: 30 hopper (modellar 55-76, 19-4101 yangi, asset_type=hopper; ЖДЦ-2), 20 platforma 13-401 (yangi bo'linma "ЖДЦ-4", УПЖТ ostida — kartotekada shu nom; hujjatda tavsifi yo'q), 1 tsisterna №15-1548. Jami texnika 1126. Ilova ("application") ustuni uchun maydon yo'q — yuklanmadi.
- Ularning oxirgi ta'mir sanalari (04c dan "inv tizimda yo'q" 150 qatordan 127 tasi) maintenance-baseline-import bilan yuklandi (ДР/КР/ВРП Хоппер, ДР/КР Платформа, ДР Цистерна). 23 qator: inv tizimda hamon yo'q (2ВС-105/6ВС-60, kartotekada yo'q: 37528, 37581, 37631, 38150, 38152 …) — texnika ma'lumoti yo'q, qo'shilmadi.
- Yon ta'sir: dvigatel yangi rejalarni avtomatik yaratadi (maintenance_plan soni oshdi).

## 2026-12-04 — Xizmat muddati (kartoteka) yuklandi
- Yangi jadval asset_service_life (migratsiya 0049 + model AssetServiceLife): xizmat muddati tugash yili, uzaytirish sanasi, qaror raqami, kim uzaytirgan, kartoteka matni (note), manba.
- 03_service_life_ready.csv → import_docs/_ready/service_life_ready.csv: "01.03.2029г." kabi 96 ta sana (avval o'qilmagan) ajratildi; 20 ta matn (masalan "Срок служба более удвоенного") note ga; "сентябрь 2026г." → oy oxiri (note da belgilangan).
- Yuklandi 1037 texnika (vagon 833, tsisterna 130, platforma 44, hopper 30). Kartotekada inv raqami takror bo'lgan 14 juft (har xil zavod raqami) — zavod raqami bo'yicha ajratildi; 2 qator mos tushmadi (yuqoridagi ro'yxat).
- Hali foydalanilmaydi: sahifa/hisobotda ko'rinmaydi, rejaga ta'sir qilmaydi. Muddati o'tganlarni (extension_until < bugun) hisoblash — keyingi qadam. Qaytarish: DROP jadval (alembic downgrade 0048).
- `alembic check` oldindan mavjud xato beradi (nomenclature_norms uzun indeks nomi), bu o'zgarishga aloqasi yo'q.
