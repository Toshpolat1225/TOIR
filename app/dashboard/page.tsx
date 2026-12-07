"use client"

import { ChartZoomControls, useChartZoom } from "@/components/ui/chart-zoom"
import { fmtPercent } from "@/lib/format"
import { useState, useEffect, useMemo, useCallback, useRef } from "react"
import Link from "next/link"
import { useRealtime } from "@/lib/use-realtime"
import { api } from "@/lib/api"
import { useSectionView } from "@/lib/section-view-context"

import type { DashboardSummary } from "@/lib/api"
import {
  Train, Wrench, CheckCircle,
  TrendingUp, ArrowUpRight, BarChart3,
  Activity, Target, CalendarDays, ClipboardList, Container, RefreshCw,
} from "@/components/ui/icons"
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, AreaChart, Area, LineChart, Line,
} from "recharts"
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel"

/* ─── Вспомогательные ─── */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl px-4 py-3 text-xs">
      <p className="font-semibold text-gray-700 dark:text-gray-200 mb-1.5">{label}</p>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {payload.map((p: any) => (
        <div key={p.name} className="flex items-center gap-2 mb-0.5">
          <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: p.color }} />
          <span className="text-gray-500 dark:text-gray-400">{p.name}:</span>
          <span className="font-semibold text-gray-900 dark:text-white">{p.value}</span>
        </div>
      ))}
    </div>
  )
}

const RADIAN = Math.PI / 180
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const renderPieLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  if (percent < 0.06) return null
  const r = innerRadius + (outerRadius - innerRadius) * 0.6
  const x = cx + r * Math.cos(-midAngle * RADIAN)
  const y = cy + r * Math.sin(-midAngle * RADIAN)
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central"
      fontSize={11} fontWeight="bold">
      {fmtPercent(percent * 100)}
    </text>
  )
}

const woStatusCfg: Record<string,{label:string;cls:string}> = {
  completed:   { label:"Выполнен", cls:"bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-400" },
  in_progress: { label:"В работе", cls:"bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400" },
  pending:     { label:"Ожидание", cls:"bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400" },
}
const prioCls: Record<string,string> = {
  critical: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
  high:     "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400",
  normal:   "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
  low:      "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400",
}
const prioLabel: Record<string,string> = {
  critical:"Критичный", high:"Высокий", normal:"Обычный", low:"Низкий"
}

const EMPTY_SUMMARY: DashboardSummary = {
  availability: [],
  assets: [],
  orders: [],
}

/* ════════════════════════════════════════
   СТРАНИЦА
════════════════════════════════════════ */
export default function DashboardPage() {
  const { effectiveSection } = useSectionView()
  const [summary, setSummary] = useState<DashboardSummary>(EMPTY_SUMMARY)
  const [effectiveSectionName, setEffectiveSectionName] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const hasLoadedRef = useRef(false)
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const loadData = useCallback(async () => {
    if (!hasLoadedRef.current) setLoading(true)
    try {
      // A single call to the new dashboard summary endpoint
      const selected = effectiveSection
        ? await api.sections.list({ limit: 1000, offset: 0 })
        : null
      const selectedUnit = selected?.items.find((section) => section.id === effectiveSection)
      setEffectiveSectionName(
        selectedUnit?.name ?? (effectiveSection ? "—" : null),
      )
      const summaryData = await api.dashboard.getSummary({ section_id: effectiveSection ?? undefined });
      setSummary(summaryData);
      setLoadError(false)
    } catch (e) {
      // A failed load is NOT «no data»: keep what was shown before, and say so (CODEX UI-01)
      console.error("Ошибка загрузки дашборда:", e)
      setEffectiveSectionName(effectiveSection ? "—" : null)
      setLoadError(true)
    } finally {
      hasLoadedRef.current = true
      setLoading(false)
    }
  }, [effectiveSection])

  useEffect(() => {
    loadData()
  }, [loadData])

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null
      void loadData()
    }, 750)
  }, [loadData])

  useEffect(() => () => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current)
  }, [])

  useRealtime(useCallback((event) => {
    if (event.resource === "work_orders" || event.resource === "fixed_assets") {
      scheduleRefresh()
    }
  }, [scheduleRefresh]), ["work_orders", "fixed_assets"])

  const orders = summary.orders ?? []
  const assets = summary.assets ?? []

  /* Фильтрация по участку: для мастера и при выборе участка админом */
  // Section scoping is applied by the API, including the master user's mandatory scope.
  const filteredOrders = orders
  const filteredAssets = assets

  /* Единицы с открытыми нарядами (ожидание или в работе) — считаем их «на ТО» */
  const assetsWithOpenOrder = useMemo(() => {
    const open = filteredOrders.filter((o: { status?: string }) => o.status === "pending" || o.status === "in_progress")
    return new Set(open.map((o) => o.fixed_asset_id))
  }, [filteredOrders])

  /* ── Счётчики активов (по отфильтрованным) + учёт открытых нарядов ── */
  const totalAssets  = filteredAssets.length
  const locoCount    = filteredAssets.filter((a: { asset_type?: string }) => a.asset_type === "locomotive").length
  const wagonCount   = filteredAssets.filter((a: { asset_type?: string }) => a.asset_type === "wagon").length
  /* В эксплуатации: статус operational и нет открытого наряда */
  const operational  = useMemo(() => 
    filteredAssets.filter((a) => 
      a.status === "operational" && !assetsWithOpenOrder.has(a.id)
    ).length,
    [filteredAssets, assetsWithOpenOrder]
  )
  /* На ТО: статус maintenance ИЛИ есть открытый наряд при статусе operational */
  const onMaint      = useMemo(() =>
    filteredAssets.filter((a) =>
      a.status === "maintenance" || (a.status === "operational" && assetsWithOpenOrder.has(a.id))
    ).length,
    [filteredAssets, assetsWithOpenOrder]
  )
  const onRepair     = filteredAssets.filter((a: { status?: string }) => a.status === "repair").length
  const outOfService = filteredAssets.filter((a: { status?: string }) => a.status === "out_of_service").length
  const availExact   = totalAssets > 0 ? (operational / totalAssets) * 100 : 0
  const availPct     = Math.round(availExact)

  /* ── Разбивка по сериям ── */
  const seriesMap: Record<string, { loco: number; wagon: number }> = {}
  for (const a of filteredAssets) {
    const s = a.series || "Прочие"
    if (!seriesMap[s]) seriesMap[s] = { loco: 0, wagon: 0 }
    if (a.asset_type === "locomotive") seriesMap[s].loco++
    else seriesMap[s].wagon++
  }
  const seriesStats = Object.entries(seriesMap)
    .map(([series, v]) => ({ series, ...v, total: v.loco + v.wagon }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)

  /* ── Счётчики нарядов ── */
  const openOrders      = filteredOrders.filter((o: { status?: string }) => o.status === "pending" || o.status === "in_progress").length
  const inProgressOrders = filteredOrders.filter((o: { status?: string }) => o.status === "in_progress").length
  const completedOrders = filteredOrders.filter((o: { status?: string }) => o.status === "completed").length

  /* ── KPI карточки ── */
  const kpi = [
    {
      title: "Всего единиц ОС",   value: totalAssets,   unit:"ед.",
      sub: effectiveSectionName ? `${"Участок"}: ${effectiveSectionName}` : "в реестре", Icon: Train,
      light:"bg-blue-50 dark:bg-blue-950/60", text:"text-blue-600 dark:text-blue-400", bar:"bg-blue-500",
      pct: 100,
    },
    {
      title: "В эксплуатации",    value: operational,   unit:"ед.",
      sub: totalAssets ? `${fmtPercent(availExact)} от парка` : "—", Icon: CheckCircle,
      light:"bg-emerald-50 dark:bg-emerald-950/60", text:"text-emerald-600 dark:text-emerald-400", bar:"bg-emerald-500",
      pct: availPct,
    },
    {
      title: "На техобслуживании", value: onMaint + onRepair, unit:"ед.",
      sub: totalAssets ? `${fmtPercent(((onMaint+onRepair)/totalAssets)*100)} от парка` : "—", Icon: Wrench,
      light:"bg-amber-50 dark:bg-amber-950/60", text:"text-amber-600 dark:text-amber-400", bar:"bg-amber-500",
      pct: totalAssets ? Math.round(((onMaint+onRepair)/totalAssets)*100) : 0,
    },
    {
      title: "Открытые наряды",   value: openOrders,    unit:"нз",
      sub: `${inProgressOrders} ${"выполняется"}`,  Icon: ClipboardList,
      light:"bg-purple-50 dark:bg-purple-950/60", text:"text-purple-600 dark:text-purple-400", bar:"bg-purple-500",
      pct: filteredOrders.length ? Math.round((openOrders / filteredOrders.length) * 100) : 0,
    },
  ]

  /* ── Состояние парка (donut) ── */
  const fleetStatus = [
    { name:"В эксплуатации", value: operational,  color:"#10b981" },
    { name:"На ТО",           value: onMaint,      color:"#f59e0b" },
    { name:"Ремонт",          value: onRepair,     color:"#f97316" },
    { name:"Списан",          value: outOfService, color:"#ef4444" },
  ].filter(s => s.value > 0)

  /* ── Последние 12 месяцев (на графиках можно приближать) ── */
  const now = new Date()
  const months6 = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (11 - i), 1)
    return {
      key:   `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`,
      label: new Intl.DateTimeFormat("ru-RU", { month: "short" }).format(d),
    }
  })

  /* ── Тренд нарядов по месяцам ── */
  const workOrdersTrend = months6.map(({ key, label }) => {
    const mo = filteredOrders.filter((o: { created_at?: string; created?: string; status?: string }) => {
      // Проверяем оба поля: created_at и created
      const dateStr = o.created_at || o.created || ""
      return dateStr.slice(0, 7) === key
    })
    return {
      month:    label,
      открыто:  mo.length,
      закрыто:  mo.filter((o: { status?: string }) => o.status === "completed").length,
      вработе:  mo.filter((o: { status?: string }) => o.status === "in_progress").length,
    }
  })

  /* ── Историческая готовность из ежедневных снимков API ── */
  const readinessByMonth = new Map(
    (summary.availability ?? []).map((point: { month: string; pct: number | null }) => [
      point.month,
      point.pct,
    ])
  )
  const availability = months6.map(({ key, label }) => ({
    month: label,
    pct: readinessByMonth.get(key) ?? null,
  }))
  const hasReadinessHistory = availability.length > 0
  const zoomBar = useChartZoom(workOrdersTrend, 3)
  const zoomArea = useChartZoom(workOrdersTrend, 3)
  const zoomLine = useChartZoom(availability, 3)

  /* ── Виды ремонта ── */
  const rkMap: Record<string,number> = {}
  for (const o of filteredOrders) {
    const parts = (o.repair_kind ?? "").split(",").map((s: string) => s.trim()).filter(Boolean)
    for (const k of parts) rkMap[k] = (rkMap[k] ?? 0) + 1
  }
  const repairKindStats = Object.entries(rkMap)
    .sort((a,b) => b[1]-a[1]).slice(0,7)
    .map(([kind,count]) => ({ kind, count }))

  /* ── Предстоящее ТО (pending наряды с датой) ── */
  const upcomingOrders = filteredOrders
    .filter((o) => o.status === "pending" && o.date_start)
    .sort((a, b) => new Date(a.date_start!).getTime() - new Date(b.date_start!).getTime())
    .slice(0, 5)

  /* ── Последние наряды ── */
  const recentWO = filteredOrders.slice(0, 5)

  /* ── Текущая дата ── */
  const todayLabel = new Date().toLocaleDateString("ru-RU", { day:"numeric", month:"long", year:"numeric" })

  if (loading) return (
    <div className="flex items-center justify-center h-96 text-gray-400 text-sm gap-3">
      <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"/>
      {"Загрузка дашборда..."}
    </div>
  )

  return (
    <div className="mx-auto min-h-full max-w-[1680px] space-y-6 bg-gray-50 p-5 sm:p-7 xl:p-9 dark:bg-gray-950">

      {/* Шапка */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{"Дашборд"}</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
            {effectiveSection ? (
              <>{"Участок"}: <span className="font-medium text-gray-700 dark:text-gray-300">{effectiveSectionName ?? "—"}</span> · {todayLabel}</>
            ) : (
              <>{"Обзор состояния парка"} · <span className="font-medium">{todayLabel}</span></>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {effectiveSection && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-600 bg-gray-100 dark:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-300">
              {"Только данные участка"}
            </div>
          )}
          <button
            type="button"
            onClick={() => loadData()}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
            title={"Обновить данные"}
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            {"Обновить"}
          </button>
          <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-800 rounded-full">
            <span className={`w-2 h-2 rounded-full ${loadError ? "bg-red-500" : "bg-emerald-500 animate-pulse"}`} />
            <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{loadError ? "Ошибка загрузки" : "Данные из БД · актуально"}</span>
          </div>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          <span>{hasLoadedRef.current && summary !== EMPTY_SUMMARY ? "Не удалось обновить данные. Показаны последние загруженные значения, они могут быть устаревшими." : "Не удалось загрузить данные дашборда. Нули ниже не означают, что данных нет."}</span>
          <button type="button" onClick={() => loadData()} disabled={loading} className="rounded-full border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:bg-gray-900 dark:text-red-300">
            {"Повторить"}
          </button>
        </div>
      )}

      <Carousel opts={{ loop: true }} className="overflow-hidden rounded-2xl">
        <CarouselContent className="ml-0">
          <CarouselItem className="basis-full pl-0">
            <section className="relative isolate flex min-h-52 flex-col justify-between overflow-hidden rounded-2xl bg-slate-950 p-6 text-white sm:min-h-56 sm:p-8">
              <div aria-hidden="true" className="absolute -right-8 -top-24 -z-10 h-80 w-80 rounded-full border-[42px] border-blue-400/10" />
              <div aria-hidden="true" className="absolute bottom-[-8rem] right-24 -z-10 h-64 w-64 rounded-full bg-blue-600/20 blur-3xl" />
              <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-300">{"Обзор парка"}</p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{"Технический парк под контролем"}</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">
                  Текущая готовность и состав основных средств{effectiveSectionName ? ` · ${effectiveSectionName}` : ""}.
                </p>
              </div>
              <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
                <div className="flex items-end gap-6">
                  <div><p className="text-3xl font-semibold tabular-nums">{totalAssets}</p><p className="mt-1 text-xs text-slate-400">{"единиц в парке"}</p></div>
                  <div className="h-10 border-l border-white/15" />
                  <div><p className="text-3xl font-semibold tabular-nums">{fmtPercent(availExact)}</p><p className="mt-1 text-xs text-slate-400">{"готовность парка"}</p></div>
                </div>
                <Link href="/dashboard/directories/assets" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-blue-50">
                  {"Реестр основных средств"} <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </section>
          </CarouselItem>
          <CarouselItem className="basis-full pl-0">
            <section className="relative isolate flex min-h-52 flex-col justify-between overflow-hidden rounded-2xl bg-[#182235] p-6 text-white sm:min-h-56 sm:p-8">
              <div aria-hidden="true" className="absolute -right-10 -top-28 -z-10 h-80 w-80 rounded-full border-[42px] border-amber-300/10" />
              <div aria-hidden="true" className="absolute bottom-[-8rem] right-24 -z-10 h-64 w-64 rounded-full bg-amber-500/15 blur-3xl" />
              <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-amber-300">{"Техническое обслуживание"}</p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{"Работы, требующие внимания"}</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Открытые задания и техника, находящаяся на обслуживании.</p>
              </div>
              <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
                <div className="flex items-end gap-6">
                  <div><p className="text-3xl font-semibold tabular-nums">{openOrders}</p><p className="mt-1 text-xs text-slate-400">{"открытых нарядов"}</p></div>
                  <div className="h-10 border-l border-white/15" />
                  <div><p className="text-3xl font-semibold tabular-nums">{onMaint + onRepair}</p><p className="mt-1 text-xs text-slate-400">{"единиц в ремонте и ТО"}</p></div>
                </div>
                <Link href="/dashboard/work-orders" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-amber-50">
                  {"Открыть наряд-заказы"} <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </section>
          </CarouselItem>
          <CarouselItem className="basis-full pl-0">
            <section className="relative isolate flex min-h-52 flex-col justify-between overflow-hidden rounded-2xl bg-[#172b28] p-6 text-white sm:min-h-56 sm:p-8">
              <div aria-hidden="true" className="absolute -right-10 -top-28 -z-10 h-80 w-80 rounded-full border-[42px] border-emerald-300/10" />
              <div aria-hidden="true" className="absolute bottom-[-8rem] right-24 -z-10 h-64 w-64 rounded-full bg-emerald-500/15 blur-3xl" />
              <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-emerald-300">{"Аналитика процессов"}</p>
                <h2 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">{"Ход выполнения работ"}</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Фактические показатели нарядов помогают следить за производственной нагрузкой.</p>
              </div>
              <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
                <div className="flex items-end gap-6">
                  <div><p className="text-3xl font-semibold tabular-nums">{completedOrders}</p><p className="mt-1 text-xs text-slate-400">{"выполнено"}</p></div>
                  <div className="h-10 border-l border-white/15" />
                  <div><p className="text-3xl font-semibold tabular-nums">{inProgressOrders}</p><p className="mt-1 text-xs text-slate-400">{"В работе"}</p></div>
                </div>
                <Link href="/dashboard/analytics" className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-emerald-50">
                  {"Перейти к аналитике"} <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </section>
          </CarouselItem>
        </CarouselContent>
        <CarouselPrevious
          aria-label="Previous dashboard highlight"
          className="left-auto right-14 top-5 h-9 w-9 translate-y-0 border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
        />
        <CarouselNext
          aria-label="Next dashboard highlight"
          className="right-4 top-5 h-9 w-9 translate-y-0 border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
        />
      </Carousel>

      {/* KPI */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpi.map(card => (
          <div key={card.title}
            className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm hover:shadow-md transition-shadow">
            <div className="flex items-start justify-between mb-4">
              <div className={`w-10 h-10 rounded-xl ${card.light} flex items-center justify-center`}>
                <card.Icon className={`w-5 h-5 ${card.text}`} />
              </div>
            </div>
            <p className="text-3xl font-bold text-gray-900 dark:text-white">
              {card.value} <span className="text-base font-normal text-gray-400">{card.unit}</span>
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{card.title}</p>
            <div className="mt-3 h-1.5 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
              <div className={`h-full rounded-full ${card.bar}`} style={{ width:`${card.pct}%` }}/>
            </div>
            <p className="text-[10px] text-gray-400 mt-1">{card.sub}</p>
          </div>
        ))}
      </div>

      {/* Парк техники — разбивка */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-gray-500"/>
            <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">{"Состав парка техники"}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              { label:"Тяговые агрегаты", value: locoCount, total: totalAssets, color:"bg-blue-500", icon: Train, iconCls:"text-blue-500" },
              { label:"Вагоны-самосвалы", value: wagonCount, total: totalAssets, color:"bg-violet-500", icon: Container, iconCls:"text-violet-500" },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-xl bg-gray-50 dark:bg-gray-800 flex items-center justify-center flex-shrink-0">
                  <item.icon className={`w-6 h-6 ${item.iconCls}`}/>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-gray-600 dark:text-gray-300 font-medium">{item.label}</span>
                    <span className="font-bold text-gray-900 dark:text-white">{item.value} <span className="text-gray-400 font-normal">ед.</span></span>
                  </div>
                  <div className="h-2.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full ${item.color} transition-all duration-700`}
                      style={{ width: item.total ? `${Math.round(item.value / item.total * 100)}%` : "0%" }}/>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1">
                    {fmtPercent(item.total ? item.value / item.total * 100 : 0)} от общего парка ({totalAssets} ед.)
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Разбивка по сериям */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <Train className="w-4 h-4 text-gray-500"/>
              <span className="text-sm font-semibold text-gray-700 dark:text-gray-200">{"По сериям техники"}</span>
          </div>
          {seriesStats.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-gray-400 text-xs">Нет данных</div>
          ) : (
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={seriesStats} layout="vertical" barSize={12}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" horizontal={false}/>
                <XAxis type="number" tick={{ fontSize:10, fill:"#9ca3af" }} axisLine={false} tickLine={false}/>
                <YAxis type="category" dataKey="series" tick={{ fontSize:10, fill:"#9ca3af" }} axisLine={false} tickLine={false} width={60}/>
                <Tooltip content={<CustomTooltip/>}/>
                <Bar dataKey="loco" name={"Локомотивы"} fill="#3b82f6" radius={[0,3,3,0]} stackId="a"/>
                <Bar dataKey="wagon" name={"Вагоны"} fill="#8b5cf6" radius={[0,3,3,0]} stackId="a"/>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>


      {/* Ряд 2: Donut + Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">

        {/* Donut */}
        <div className="lg:col-span-2 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950 flex items-center justify-center">
              <Target className="w-3.5 h-3.5 text-blue-600"/>
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{"Состояние парка"}</p>
              <p className="text-xs text-gray-400">{"Распределение по статусу"}</p>
            </div>
          </div>
          {fleetStatus.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-gray-400 text-xs">Нет данных</div>
          ) : (
            <div className="flex items-center gap-4">
              <PieChart width={160} height={160}>
                <Pie data={fleetStatus} cx="50%" cy="50%"
                  innerRadius={45} outerRadius={75}
                  dataKey="value" labelLine={false} label={renderPieLabel}>
                  {fleetStatus.map((e,i) => <Cell key={i} fill={e.color}/>)}
                </Pie>
                <Tooltip content={<CustomTooltip/>}/>
              </PieChart>
              <div className="flex-1 space-y-2">
                {fleetStatus.map(s=>(
                  <div key={s.name} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background:s.color }}/>
                      <span className="text-xs text-gray-600 dark:text-gray-300">{s.name}</span>
                    </div>
                    <span className="text-xs font-bold text-gray-900 dark:text-white">{s.value}</span>
                  </div>
                ))}
                <div className="pt-2 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
                  <span className="text-xs text-gray-400">{"Итого"}</span>
                  <span className="text-xs font-bold text-gray-900 dark:text-white">{totalAssets}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bar — Наряды по месяцам */}
        <div className="lg:col-span-3 bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950 flex items-center justify-center">
                <BarChart3 className="w-3.5 h-3.5 text-amber-600"/>
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{"Наряд-заказы по месяцам"}</p>
                <p className="text-xs text-gray-400">{"Последние 12 месяцев"}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 text-xs">
              <ChartZoomControls zoom={zoomBar}/>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-purple-500"/><span className="text-gray-500">Открыто</span></span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-emerald-500"/><span className="text-gray-500">Закрыто</span></span>
              <span className="flex items-center gap-1"><span className="w-2 h-2 rounded bg-amber-400"/><span className="text-gray-500">В работе</span></span>
            </div>
          </div>
          {workOrdersTrend.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-gray-400 text-xs">Нет данных</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={zoomBar.view} barGap={2} barSize={14}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false}/>
                <XAxis dataKey="month" tick={{ fontSize:11, fill:"#9ca3af" }} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fontSize:11, fill:"#9ca3af" }} axisLine={false} tickLine={false} width={24} allowDecimals={false}/>
                <Tooltip content={<CustomTooltip/>}/>
                <Bar dataKey="открыто"  name={"Открыто"}  fill="#8b5cf6" radius={[3,3,0,0]}/>
                <Bar dataKey="закрыто"  name={"Закрыто"}  fill="#10b981" radius={[3,3,0,0]}/>
                <Bar dataKey="вработе"  name={"В работе"} fill="#f59e0b" radius={[3,3,0,0]}/>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Ряд 3: Area + Line */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* Area */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950 flex items-center justify-center">
                <Activity className="w-3.5 h-3.5 text-purple-600"/>
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{"Динамика нарядов"}</p>
                <p className="text-xs text-gray-400">{"Открыто / закрыто / в работе"}</p>
              </div>
            </div>
            <ChartZoomControls zoom={zoomArea}/>
          </div>
          {workOrdersTrend.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-gray-400 text-xs">Нет данных</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <AreaChart data={zoomArea.view}>
                <defs>
                  <linearGradient id="gradOpen"  x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#8b5cf6" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="gradClose" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#10b981" stopOpacity={0.15}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false}/>
                <XAxis dataKey="month" tick={{ fontSize:11, fill:"#9ca3af" }} axisLine={false} tickLine={false}/>
                <YAxis tick={{ fontSize:11, fill:"#9ca3af" }} axisLine={false} tickLine={false} width={24} allowDecimals={false}/>
                <Tooltip content={<CustomTooltip/>}/>
                <Area type="monotone" dataKey="открыто" name={"Открыто"}  stroke="#8b5cf6" strokeWidth={2} fill="url(#gradOpen)"  dot={{ r:3, fill:"#8b5cf6" }}/>
                <Area type="monotone" dataKey="закрыто" name={"Закрыто"}  stroke="#10b981" strokeWidth={2} fill="url(#gradClose)" dot={{ r:3, fill:"#10b981" }}/>
                <Area type="monotone" dataKey="вработе" name={"В работе"} stroke="#f59e0b" strokeWidth={2} fill="none"            dot={{ r:3, fill:"#f59e0b" }} strokeDasharray="4 2"/>
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Line — готовность */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950 flex items-center justify-center">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600"/>
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{"Готовность парка"}</p>
                <p className="text-xs text-gray-400">{"% исправных единиц ОС · приблизительно"}</p>
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <ChartZoomControls zoom={zoomLine}/>
              <p className="text-xl font-bold text-gray-900 dark:text-white">{fmtPercent(availExact)}</p>
              <p className="text-[10px] text-gray-400">от {totalAssets} ед.</p>
            </div>
          </div>
          {totalAssets === 0 ? (
            <div className="flex items-center justify-center h-40 text-gray-400 text-xs">Нет данных</div>
          ) : !hasReadinessHistory ? (
            <div className="flex items-center justify-center h-40 text-xs text-gray-400">Нет данных</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={zoomLine.view}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" vertical={false}/>
                <XAxis dataKey="month" tick={{ fontSize:11, fill:"#9ca3af" }} axisLine={false} tickLine={false}/>
                <YAxis domain={[0,100]} tick={{ fontSize:11, fill:"#9ca3af" }} axisLine={false} tickLine={false} width={30}
                  tickFormatter={v=>`${v}%`}/>
                <Tooltip content={<CustomTooltip/>} formatter={(v: number)=>[fmtPercent(v),"Готовность"]}/>
                <Line type="monotone" dataKey="pct" name="Готовность"
                  stroke="#10b981" strokeWidth={2.5}
                  dot={{ r:4, fill:"#10b981", strokeWidth:2, stroke:"#fff" }}
                  activeDot={{ r:6 }}/>
              </LineChart>
            </ResponsiveContainer>
          )}
          <div className="flex items-center gap-2 mt-2 text-xs text-gray-400">
            <span className="w-6 border-t-2 border-dashed border-gray-300"/>
            <span>Целевой показатель: 80%</span>
          </div>
        </div>
      </div>

      {/* Ряд 5: виды ремонта + предстоящее + наряды */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Виды ремонта */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950 flex items-center justify-center">
              <Wrench className="w-3.5 h-3.5 text-indigo-600"/>
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{"По видам ремонта"}</p>
              <p className="text-xs text-gray-400">{"Количество нарядов"}</p>
            </div>
          </div>
          {repairKindStats.length === 0 ? (
            <div className="flex items-center justify-center h-24 text-gray-400 text-xs">Нет данных</div>
          ) : (
            <div className="space-y-2.5">
              {repairKindStats.map(r => {
                const max = Math.max(...repairKindStats.map(x=>x.count))
                const pct = Math.round((r.count/max)*100)
                return (
                  <div key={r.kind}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-gray-700 dark:text-gray-300 w-16 truncate">{r.kind}</span>
                      <span className="text-xs text-gray-500">{r.count} нз</span>
                    </div>
                    <div className="h-2 rounded-full bg-gray-100 dark:bg-gray-800 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-blue-500"
                        style={{ width:`${pct}%` }}/>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Предстоящее ТО */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950 flex items-center justify-center">
              <CalendarDays className="w-3.5 h-3.5 text-amber-600"/>
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{"Запланированное ТО"}</p>
              <p className="text-xs text-gray-400">{"Ближайшие наряды"}</p>
            </div>
          </div>
          {upcomingOrders.length === 0 ? (
            <div className="flex items-center justify-center h-24 text-gray-400 text-xs">{"Нет запланированных нарядов"}</div>
          ) : (
            <div className="space-y-2">
              {upcomingOrders.map((item) => (
                <div key={item.id}
                  className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 flex items-center justify-center">
                      <Train className="w-3 h-3 text-gray-500"/>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-900 dark:text-white truncate max-w-[80px]">{item.unit}</p>
                      <p className="text-[10px] text-gray-400">{item.repair_kind}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${prioCls[item.priority ?? "normal"] ?? prioCls.normal}`}>
                      {prioLabel[item.priority ?? "normal"] ?? "Обычный"}
                    </span>
                    <span className="text-[10px] text-gray-400 whitespace-nowrap">{item.date_start}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Последние наряды */}
        <div className="bg-white dark:bg-gray-900 rounded-2xl border border-gray-100 dark:border-gray-800 p-5 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950 flex items-center justify-center">
              <ArrowUpRight className="w-3.5 h-3.5 text-blue-600"/>
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">{"Последние наряды"}</p>
              <p className="text-xs text-gray-400">
                {completedOrders} выполнено · {openOrders} открыто
              </p>
            </div>
          </div>
          {recentWO.length === 0 ? (
            <div className="flex items-center justify-center h-24 text-gray-400 text-xs">{"Нет нарядов"}</div>
          ) : (
            <div className="space-y-2">
              {recentWO.map((wo) => (
                <div key={wo.id}
                  className="p-2.5 rounded-xl bg-gray-50 dark:bg-gray-800/60">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-mono text-gray-400 truncate">{wo.id}</span>
                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${(woStatusCfg[wo.status ?? "pending"] ?? woStatusCfg.pending).cls}`}>
                      {(woStatusCfg[wo.status ?? "pending"] ?? woStatusCfg.pending).label}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-blue-600 dark:text-blue-400 truncate">{wo.unit}</p>
                  <p className="text-xs text-gray-600 dark:text-gray-300 truncate">{wo.description}</p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{wo.tech}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

    </div>
  )
}
