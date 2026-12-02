# Tozalash tahlili (2026-12-02). Hech narsa o'chirilmagan.

Maqsad: o'lik, keraksiz yoki eskirgan papka, fayl va kod qismlarini topish. O'chirish faqat tasdiqdan keyin.

## 1. Papka va fayllar (ildiz va katta hajm)

| Yo'l | Hajmi | Git'da | Holat | Tavsiya |
|---|---|---|---|---|
| `backups/` | 19 GB | yo'q (ignored) | avtomatik dumplar (`auto-*.dump`) | Saqlash sonini cheklash (masalan oxirgi 10 ta). O'chirish faqat tasdiq bilan |
| `Bridge_Scale 93.mdb`, `Bridge_Scale 97.mdb` | 272 + 401 MB | yo'q (ignored) | **ISHLATILADI**: `scripts/scales_collector/collector.py` | **O'CHIRMANG** |
| `_QUARANTINE_olik_fayllar/` | 133 MB | ha (10 fayl) | karantin, 2026-11-23 da yaratilgan. README: "bir hafta" dan keyin o'chirish mumkin, hozir 9 kun | O'chirish mumkin (tasdiq bilan). Ichida `root/p03_20261113_153306.dump` (133 MB eski baza nusxasi) |
| `reports/` | 324 KB | yo'q (ignored) | eski hisobot CSV lari | O'chirish mumkin |
| `Caddyfile.backup` | 4 KB | ha | eski nusxa (git tarixida bor) | O'chirish mumkin |
| `tsconfig.tsbuildinfo`, `.next/`, `node_modules/`, `.venv/`, `backend/.venv/` | — | yo'q | yasalma (build/cache) | Kerak emas, lekin o'chirish shart emas |
| `.env`, `.env.local`, `.env.gtk`, `.env.docker.local` | — | yo'q | sozlama (sir) | Tahlil qilinmadi, ochilmadi. Ular faqat ishlashi uchun |

## 2. Kod: ishlatilmaydigan fayllar

- **Frontend (`app/`, `components/`, `lib/`):** import grafi bo'yicha ulanmagan fayl **yo'q** (123 fayl hammasi ishlatiladi).
- **Backend:** `app/` ichida hech kim chaqirmagan modul **1 ta**: `backend/app/services/mileage_attribution.py` (219 qator). U faqat o'z testida (`test_mileage_attribution.py`) ishlatiladi. Hujjat (`docs/WAGON_MILEAGE_P0_2_IMPLEMENTATION_PLAN.md`) uni "eski engine, cutover'da o'chiriladi" deb yozgan. Cutover bo'lmaguncha ehtiyotkorlik bilan.

## 3. Kod: ishlatilmaydigan funksiya va eksportlar

**Backend (servis va repozitoriy, `vulture` + qo'lda tekshirildi):**
- `repositories/asset_field_changes.py: list_changes` — faqat ta'rifi bor.
- `repositories/gps.py: stored_day_distances`, `gtk_days` — faqat ta'rifi bor.
- `repositories/gtk.py: get_locomotive_mileage_checkpoints` — faqat ta'rifi bor.
- `repositories/assets.py: find_assets_by_name`, `list_wialon_assets` — faqat testlardagi `mock` nomlarida (`test_wialon_pull.py`). Testlar ham shularni yangilash kerak bo'ladi.
- `repositories/maintenance.py: upsert_scheduled_plan` — faqat testda.
- `core/localization.py: parse_locale` — faqat `test_localization.py` da.
- `integrations/base.py: SourceAdapter` — faqat `test_asset_matching.py` da (protokol).

**Frontend (eksport qilingan, lekin hech qayerda ishlatilmagan):**
- `app/dashboard/analytics/_components/AnalyticsElements.tsx`: `AiSectionSkeleton`, `KpiCard`
- `app/dashboard/maintenance/_components/EquipmentBadge.tsx`: `AssetTypeChip`
- `app/dashboard/scales/_components/cards.tsx`: `NoData`
- `app/dashboard/work-orders/_components/types.ts`: `WorkOrderListFilters`
- `lib/assistant.ts`: `LOW_CONFIDENCE`
- `lib/gps-analytics.ts`: `confidenceColor`, `flagHint`, `basisHint`
- `lib/gps-view.ts`: `toneColor`

**`lib/api.ts` da frontenddan hech qachon chaqirilmagan metodlar (28 ta):**
`gtk.matchReport, gtk.downloadMatchReport, gtk.createCarriageAsset, gtk.wagonMileage, auditLogs.get, departments.create/update/remove, employees.get, nomenclature.get, fixedAssets.passportReport, workOrders.get/remove/normCheck, maintenanceLive.baselines, maintenanceSettings.update, nomenclatureNorms.get/create/update/remove, workTypes.get, maintenanceIntervals.get, analytics.supplierTerms, analytics.purchaseOrders, reports.list, reports.downloadCsv, assistant.status, assistant.help`
(Ba'zilari yangi endpointlar uchun tayyor turibdi. Ularni o'chirish o'rniga qoldirish ham mumkin.)

## 4. Ishlatilmaydigan konfiguratsiya va eski qoidalar

- `docker-compose.yml`: barcha xizmatlar kerak (postgres, backend, frontend, proxy, backup, whisper). O'chirish kerak emas.
- `Dockerfile` (ildiz, frontend uchun) va `backend/Dockerfile`: ikkalasi ham kerak.
- `app/globals.css`: olib tashlangan mavzular (Арктика/Океан/Изумруд) uchun CSS bloklari qolgan (`:root[data-theme="ocean"]`, `emerald`, `light` ga tegishli). Ishlatilmaydi, lekin xavfsiz o'chirish mumkin.
- `docs/`: 11 MB, ko'p fayllar bir martalik tahlil va tarix (masalan `docs/audit/`, `write_docs*`). Ular o'chirilmasa ham zarar qilmaydi. Keraksizlarini `docs/archive/` ga ko'chirish mumkin.

## 5. Tavsiya qilinadigan tartib (tasdiqdan keyin)

1. Xavfsiz (qiymati yo'q, git'da nusxasi bor): `_QUARANTINE_olik_fayllar/`, `reports/`, `Caddyfile.backup`, CSS'dagi olib tashlangan mavzular.
2. Backup saqlash siyosati: `backups/` ichida faqat oxirgi 10 ta dump qoldirish (19 GB dan kamayadi).
3. Kod: 7 ta backend funksiya va 7 ta frontend eksport. Testlar bilan birga, bir qadamda.
4. Testlar faqat o'chirilgan funksiyani ishlatayotgan bo'lsa, ularni ham yangilash.
5. `mileage_attribution.py`: cutover tugamaguncha qoldirish (hujjatga qarang).

## 6. Tekshirilmagan

- `vulture` faqat 60%+ ishonch bilan ishladi. Dinamik chaqiruvlar (`getattr`, string nomlar) topilmagan bo'lishi mumkin.
- Frontendda lokal o'lik kod ESLint `no-unused-vars` bilan tekshirilgan (natija: yo'q).
- `docs/` ichidagi eski hujjatlarning dolzarbligi tekshirilmagan.
