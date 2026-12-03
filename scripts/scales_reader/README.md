# TOIR — tarozi o'quvchisi (scales-reader)

Serverdagi konteyner. Ikki tarozi kompyuterining `Bridge_Scale.mdb` (Access/JET4) faylini SMB1 ulashma orqali **faqat o'qiydi** (`mdbtools`)
va o'zgargan qatorlarni backend'ga yuboradi (`POST /api/v1/scales/ingest`, Windows kollektori bilan bir xil JSON). Arxitektura: `docs/SCALES_ARCHITECTURE.md`.

## Yoqish (bir marta)
`.env` ga (qiymatlarni o'zingiz yozing, parol chatga/gitga tushmasin):
```
SCALES_SMB_USER=...
SCALES_SMB_PASS=...
```
```
docker compose -f docker-compose.yml -f docker-compose.lan.yml --profile scales-reader up -d --build scales-reader
docker compose -f docker-compose.yml -f docker-compose.lan.yml logs -f scales-reader
```
Standart `up -d` bu servisni **ishga tushirmaydi** (profile).

## Qanday ishlaydi
- Har 60 s: fayl `mtime/hajm` o'zgarmagan va 300 s o'tmagan bo'lsa faqat yurak urishi (bo'sh push), aks holda `Составы` va `Вагоны` to'liq o'qiladi.
- Qator xeshi `/state/state.json` bilan solishtiriladi; faqat yangi/o'zgargan qatorlar yuboriladi (operator keyin tuzatgan qator ham ilinadi).
- Holat yo'qolsa hammasi qayta yuboriladi: backend upsert takrorlanuvchi, zarar yo'q.
- Bitta tarozi o'chiq bo'lsa ikkinchisi davom etadi. Docker healthcheck: oxirgi 15 daqiqada kamida bitta tarozi muvaffaqiyatli o'tgan bo'lsin.
- `:ro` konteyner ichida, shuning uchun o'quvchi tarozi PC'ga yoza olmaydi (SMB `rw` ruxsati faqat ulanish darajasida).

## Buyruqlar
```
docker compose ... run --rm --no-deps scales-reader --check      # ikkala tarozini o'qiydi, hech narsa yubormaydi
docker compose ... run --rm --no-deps scales-reader --dry-run    # nima yuborilishini sanaydi
python3 -m unittest discover -s scripts/scales_reader/tests      # testlar (Docker kerak emas)
```
Sozlamalar (muhit): `SCALES_READER_POSTS` (93,97), `SCALES_READ_INTERVAL` (60), `SCALES_SMB_MODE` (rw), `SCALES_93_HOST`, `SCALES_97_HOST`.

## Muhim
- Windows kollektori (`scripts/scales_collector`) bilan **bir vaqtda ishlatmang**: ular float'ni har xil matn qiladi, backend xeshi farq qiladi va qatorlar qayta-qayta yangilanadi.
- Birinchi yuborishda ko'p sostav "changed" bo'lishi normal (bir martalik xesh farqi, ma'lumot bir xil).
