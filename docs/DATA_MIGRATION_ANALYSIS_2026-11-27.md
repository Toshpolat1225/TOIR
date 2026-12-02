# Tahlil: docs/templates/Data — yangi, eski va ziddiyatli ma'lumotlar (2026-11-27)

Maqsad: har bir fayl eski (allaqachon yuklangan) yoki yangi ekanini aniqlash, ziddiyatlarni ko'rsatish va migratsiya rejasini berish.
Hech narsa bazaga yozilmadi. Bu hujjat faqat o'qish va tahlil natijasi.

## 1. Asosiy holat (toir_local, o'qish)
- Migratsiya jurnali: 3 ta partiya bor (ЖДЦ-1 ПТОВ, УПЖТ tepловоз, ЖДЦ-2 ВРП). Hammasi bekor qilingan (reverted): vagonlarda `last_maint_date` = 0 ta (835 tadan).
- `maintenance_intervals`: faqat 9 ta, hammasi lokomotiv (ТО-1..КР, СР) + test. Vagon intervallari yo'q.
- Demo bazasida (toir_demo) eski partiyalar qo'llanilgan (ЖДЦ-1 ПТОВ 522, ЖДЦ-2 ВРП 306).

## 2. Fayllar holati
| Fayl | Nima | Holat | Maqsad jadvali | Qaror kerakmi |
|---|---|---|---|---|
| вагон/ЖДЦ-1 ПТОВ готов.xlsx | 529 vagon, «Охирги ПТОВ ремонт» | Eski, jurnal bor, live bekor qilingan | vagon oxirgi ta'mir sanasi | Ha (ПТОВ → qaysi tur?) |
| вагон/ЖДЦ-1 ВРП готов.xlsx | Xuddi o'sha 529 vagon, «Охирги проф. ремонт» | **YANGI, ziddiyatli** | ВРП ta'mir sanasi | Ha |
| вагон/ЖДЦ-2 ВРП готов.xlsx | ЖДЦ-2 vagonlari, проф. ремонт | Eski, jurnal bor (52 inv topilmagan) | ВРП | Yo'q (faqat qayta yuklash) |
| вагон/Электрон картотека ВАГОН 2026надзор.xls | 907 vagon, ДР va КР sanalari (Excel), срок службы, продление, technical decision raqami | **YANGI, eng to'liq manba** | ДР, КР, срок | Ha (ustuvorlik) |
| вагон/Norma_2027 ИНТЕРВАЛ РЕМОНТ.xlsx | Vagon turi × yosh oralig'i → ta'mir intervali (ЖДЦ-1/ЖДЦ-2, ВРП/ПТОВ) | **YANGI** | vagon intervallari (yangi qatorlar) | Ha (intervallarni qo'shish) |
| вагон/Norma_2027 йигма норма + ДР/КР 2027 (2ВС-105, 6ВС-60, платформа, цистерна) | Vagon material normalari 2027 | Eski, csv bilan yuklangan (8 ta) | norms | Yo'q |
| вагон/Норма расхода на ДР/КР хоппер-дозатор 2027 | Хоппер-дозатор 2027 | **YANGI emas, lekin yuklanmagan** | norms | Yo'q, faqat yuklash |
| вагон/Норма_2026_* (1-ТЙЦ ПТОВ, Проф.ремонт 2ВС-105, 6ВС-60, хоппер) | 2026 normalari | Yuklanmagan, 2027 dan eski | norms | Ha: 2027 bilan almashtiriladimi? |
| Последние ремонты локомотивов УПЖТ 2026.xls | Teplovoz ТР-1/ТР-3/КР-2 sanalari | Eski: jurnal bor | last repair | Yo'q (qayta yuklash) |
| Устредненая норма КР-2, ТР-3 ТЭМ, 2ТЭ116 2025.xls | Teplovoz normalari | Eski: norms csv bilan yuklangan | norms | Yo'q |
| Усредненая норма на ТР-1, ТО-3 на 2025.xls | Teplovoz normalari (ТР-1, ТО-2, ТО-3) | Eski: norms csv bilan yuklangan | norms | Yo'q |
| 001. Нормы межремонтного пробега… локомотивов.xls | Teplovoz межремонтный пробег (ТО-1 5000 km, ТО-2 15000, ТО-3 30000, ТР-1 100000, ТР-3 400000, КР 1,6 mln, СР 800 000 — bazadagi raqamlar shu manbaga o'xshaydi) | Ehtimol allaqachon kiritilgan | maintenance_intervals | Tekshirish kerak |
| Запасные части к тепловозов ТЭМ.xlsx | 1C «Ведомость по партиям»: sklad, nomenklatura, birlik, qoldiq (13.11.2026 sanasi) | **YANGI — sklad uchun asosiy manba** | stock_balances | Ha (1C format parseri) |
| Норма ГСМ (общая) с отработкой 2025.xls | Teplovoz yoqilg'i/moy normalari (ТО-2…КР-2, har seriya) | **YANGI** | ГСМ normalari (jadval yo'q) | Ha (yangi jadval kerak — schema) |
| Парк приписки (тепловоз).xls | 145 teplovoz: model, zav.№, inv, oxirgi ta'mir (faqat yil: «КР-2 - 2020»), xizmat muddati | Qisman yangi | tekshiruv (year_built, oxirgi ta'mir) | Yo'q, tekshiruv uchun |
| Приложение к положению ППР 2020 (pdf) | Ta'mir tizimi nizomi | Ma'lumot uchun | — | Yo'q |
| Электрон картотека… (sheetlar: Платформа, Хоппера, Цистерна, 2021) | Shu fayl ichida | yuqoridagi bilan bir xil | | |

## 3. Ziddiyatlar (raqamlar bilan)
1. **ЖДЦ-1 ПТОВ va ВРП bir xil 529 vagon**, lekin 529 tasida ham sana farq qiladi (0 ta mos). ПТОВ va ВРП turli ta'mir turlari, shuning uchun bitta `last_maint_date` maydoniga yozish mumkin emas: ikkinchisi birinchisini «already_has_other_value» deb rad etadi.
2. **Картотека ДР sanasi ВРП fayliga mos kelmaydi**: 529 tadan 1 tasi mos (inv 37539: ВРП 2026-11-01, картотека ДР 2026-03-31). Картотека KR sanasi ham mos emas. Demak uchta manba (ПТОВ, ВРП, картотека) bir-biriga zid.
3. **Картотekaning boshqa bo'limlari**: 907 ta yozuvda «Кальмакыр» (438+143) va ЖДЦ-4 (20) bor. Bular bizning ЖДЦ-1/ЖДЦ-2 emas, faqat ЖДЦ-1/ЖДЦ-2 ni olish kerak.
4. **Парк приписки**: sanalar faqat yil (masalan «КР-2 - 2020»). To'liq sana emas, shuning uchun baseline uchun to'g'ri kelmaydi, faqat solishtirish uchun.
5. **Vagon intervallari** (2027 jadvali) bazada yo'q: maintenance_intervals da vagon qatorlari 0.

## 4. Taklif qilinadigan migratsiya (qaror qabul qilingandan keyin)
A. **Vagon ta'mirlari** — har bir ta'mir turi alohida baseline'ga (asset_maintenance_baseline, `interval_id` orqali), `last_maint_date` ga emas:
   - ПТОВ → ТО-1В / ТО-2В (qaror kerak);
   - ВРП/картотека ДР → ДР; КР → КРВ.
   - Ustuvorlik: картотека (eng to'liq, KR/ДР bilan) > ВРП > ПТОВ. Yoki siz aytgan manba.
   - Sanalar tekshiriladi: kelajakdagi sana, 1900 dan oldingi sana rad etiladi.
B. **Vagon intervallari** (ИНТЕРВАЛ jadvali): maintenance_intervals ga vagon turi bo'yicha qatorlar (interval_days), `asset_types={wagon}`. Bu schema emas, faqat ma'lumot — ruxsat kerak.
C. **Sklad (1C)** — «Запасные части ТЭМ» faylini to'g'ridan-to'g'ri o'qiydigan parser: sklad = 1-ustun, nomenklatura = 4-ustun, birlik = 8-ustun, konechniy ostatok (qoldiq) = 17-ustun; partiya qatorlari yig'iladi. stock_balances ga yoziladi. Ruxsat: tayyor jadvallar, faqat yangi format.
D. **Teplovoz ГСМ normalari** — yangi jadval kerak (schema o'zgarishi) → alohida reja va ruxsat.
E. **Teplovoz ta'mir sanalari (УПЖТ)** — qayta yuklash (live bekor qilingan); manba bitta, ziddiyat yo'q.
F. **Хоппер-дозатор 2027 normalari** — csv qilib yuklash (yangi, lekin ma'lumot aniq).
G. **2026 normalari** — 2027 bilan almashtirilishi kerakmi yoki yo'q (siz hal qilasiz).

## 5. Sizdan kerak bo'lgan qarorlar
1. Vagon ta'mir sanalari uchun **qaysi manba ustun**: картотека, ВРП yoki ПТОВ? Va ПТОВ ni ТО-1В/ТО-2В deb hisoblaymizmi?
2. Vagon intervallari (2027 jadvali) bazaga qo'shilsinmi (ma'lumot, schema emas)?
3. 1C sklad faylini shu formatda qabul qilamizmi (yuqoridagi «Запасные части ТЭМ» shakli)?
4. ГСМ normalari uchun yangi jadval ochishga ruxsat berasizmi (alohida reja bilan)?
5. 2026 normalari: 2027 ni ustun qo'yamizmi?

Qaror olinmaguncha bazaga hech narsa yozilmaydi. Asosiy bazadagi teplovoz ma'lumotlari (УПЖТ) va sklad (1C) importi qarorlardan mustaqil, ularni birinchi qilish mumkin.

## 6. Tekshirilmagan
- Yuqoridagi ustun indekslari (1C, картотека) faqat namunaviy qatorlarda tekshirilgan, to'liq fayl bo'yicha dry-run qilinmagan.
- 001 normalari bazadagi raqamlarga mosligi tekshirilmagan.
- Хоппер 2027 va 2026 fayllari o'qilmagan (faqat sarlavha).
