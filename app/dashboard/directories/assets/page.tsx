"use client"

import Link from "next/link"
import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import { useRealtime } from "@/lib/use-realtime"
import { useDebouncedValue } from "@/lib/use-debounced-value"
import {
  api,
  ApiHttpError,
  type FixedAssetCreate,
  type FixedAssetUpdate,
  type FixedAsset as ApiFixedAsset,
  type AssetModel,
  type AssetSource,
  type AssetSourceLink,
  type UnifiedAsset,
  type WialonUnit,
  type WialonUnitDetail,
  type GtkFixedAssetDetail,
  type AssetCatalogItem,
  type FixedAssetStats,
  type SectionTreeNode,
  type FixedAssetInventoryImportPreviewItem,
  type FixedAssetInventoryImportApplyRow,
  type FixedAssetsPassportImportPreview,
  type WagonMileageOpening,
  type WagonMileageSummary,
  type AssetOverview,
} from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { useSections, type SectionData } from "@/lib/use-sections"
import {
  Train, Container, Plus, Search, X, Save, ChevronDown,
  CheckCircle, Wrench, AlertTriangle, XCircle,
  CalendarDays, SlidersHorizontal, Pencil, Radio, Trash2, Package, MapPin, Building2
} from "@/components/ui/icons"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SourceAssetPickerDialog } from "@/components/fixed-assets/source-asset-picker-dialog"
import { Asset360Dialog, fmtDay, type Asset360Tab } from "@/components/fixed-assets/asset-360-dialog"
import { POSITION_LABEL, positionColor, type PositionVerdict } from "@/lib/gps-view"

/* ════════════════════════════════════════
   Types
════════════════════════════════════════ */
type AssetType = string
type AssetStatus = string
type WagonMileageLocale = "uz-Latn" | "uz-Cyrl" | "ru"

const wagonMileageText: Record<WagonMileageLocale, Record<string, string>> = {
  "uz-Latn": {
    summary: "Vagon probegi",
    opening: "Tasdiqlangan boshlang'ich probeg",
    projected: "Joriy proyeksiya",
    confirmed: "Tasdiqlangan",
    estimated: "Hisoblangan",
    held: "Kutilayotgan",
    history: "Probeg tarixi",
    request: "Boshlang'ich probeg so'rovi",
    mileage: "Boshlang'ich probeg, km",
    effective: "Amal qilish boshlanishi",
    note: "Asos (ixtiyoriy)",
    submit: "Tasdiqqa yuborish",
    sending: "Yuborilmoqda...",
    pending: "Tasdiq kutilmoqda",
    approved: "Tasdiqlandi",
    superseded: "Almashtirildi",
    rejected: "Rad etildi",
    approve: "Tasdiqlash",
    otherAdmin: "Boshqa admin tasdiqlashi kerak.",
    noOpening: "Tasdiqlangan boshlang'ich probeg yo'q.",
    loadError: "Probeg tarixini yuklab bo'lmadi.",
    enterValues: "Probeg va boshlanish sanasini kiriting.",
    submitError: "Boshlang'ich probegni yuborib bo'lmadi.",
    approveError: "Boshlang'ich probegni tasdiqlab bo'lmadi.",
    submittedHistoryError: "So'rov yuborildi, ammo tarix yangilanmadi.",
    approvedHistoryError: "Tasdiq saqlandi, ammo tarix yangilanmadi.",
  },
  "uz-Cyrl": {
    summary: "Вагон пробеги",
    opening: "Тасдиқланган бошланғич пробег",
    projected: "Жорий проекция",
    confirmed: "Тасдиқланган",
    estimated: "Ҳисобланган",
    held: "Кутилаётган",
    history: "Пробег тарихи",
    request: "Бошланғич пробег сўрови",
    mileage: "Бошланғич пробег, км",
    effective: "Амал қилиш бошланиши",
    note: "Асос (ихтиёрий)",
    submit: "Тасдиққа юбориш",
    sending: "Юборилмоқда...",
    pending: "Тасдиқ кутилмоқда",
    approved: "Тасдиқланди",
    superseded: "Алмаштирилди",
    rejected: "Рад этилди",
    approve: "Тасдиқлаш",
    otherAdmin: "Бошқа админ тасдиқлаши керак.",
    noOpening: "Тасдиқланган бошланғич пробег йўқ.",
    loadError: "Пробег тарихини юклаб бўлмади.",
    enterValues: "Пробег ва бошланиш санасини киритинг.",
    submitError: "Бошланғич пробегни юбориб бўлмади.",
    approveError: "Бошланғич пробегни тасдиқлаб бўлмади.",
    submittedHistoryError: "Сўров юборилди, аммо тарих янгиланмади.",
    approvedHistoryError: "Тасдиқ сақланди, аммо тарих янгиланмади.",
  },
  ru: {
    summary: "Пробег вагона",
    opening: "Подтверждённый начальный пробег",
    projected: "Текущая проекция",
    confirmed: "Подтверждённый",
    estimated: "Расчётный",
    held: "Ожидающий",
    history: "История пробега",
    request: "Запрос начального пробега",
    mileage: "Начальный пробег, км",
    effective: "Дата начала действия",
    note: "Основание (необязательно)",
    submit: "Отправить на подтверждение",
    sending: "Отправка...",
    pending: "Ожидает подтверждения",
    approved: "Подтверждён",
    superseded: "Заменён",
    rejected: "Отклонён",
    approve: "Подтвердить",
    otherAdmin: "Нужно подтверждение другого администратора.",
    noOpening: "Нет подтверждённого начального пробега.",
    loadError: "Не удалось загрузить историю пробега.",
    enterValues: "Укажите пробег и дату начала действия.",
    submitError: "Не удалось отправить начальный пробег.",
    approveError: "Не удалось подтвердить начальный пробег.",
    submittedHistoryError: "Запрос отправлен, но историю не удалось обновить.",
    approvedHistoryError: "Баланс подтверждён, но историю не удалось обновить.",
  },
}

function russianApiError(error: unknown, fallback: string): string {
  if (!(error instanceof ApiHttpError)) return fallback
  const reason = error.status === 403
    ? "недостаточно прав"
    : error.status === 404
      ? "основное средство не найдено"
      : error.status === 409
        ? "данные конфликтуют с уже сохранёнными"
        : error.status === 422
          ? "проверьте введённые данные"
          : "ошибка сервера"
  return `${fallback} Причина: ${reason} (HTTP ${error.status}).`
}

type FixedAsset = {
  id:           string
  name:         string   // Asset display name
  assetTypeLabel?: string
  statusLabel?: string
  assetType:    AssetType
  series:       string
  depot:        string
  sectionId:    string | null
  status:       AssetStatus
  commDate:     string   // Commissioning date
  yearBuilt:    string
  mileage:      string
  lastMaint:    string
  nextMaint:    string
  invNumber:    string   // Fixed-asset inventory number
  initialCost:  string   // Initial cost
  owner:        string
  wialonId:     string | null
  /** Mileage synchronized from Wialon. */
  wialonLastSync?: string | null
  wialonOnline?: boolean
  source: UnifiedAsset["source"]
  unitId: string | null
  wialonMileage: string
  engineHours: string
  speed: string
  lastMessageAt: string | null
  suspectAbsolute: boolean
  orgUnitId: string | null
  number?: string
  modelId?: string | null
  serialNumber?: string
  accountingInvNumber?: string
  commissionedAt?: string | null
  decommissionedAt?: string | null
}

/* ════════════════════════════════════════
   Catalogs
════════════════════════════════════════ */
const statusConfig: Record<string, { label: string; icon: React.ElementType; cls: string; dot: string }> = {
  operational:    { label: "В эксплуатации", icon: CheckCircle,   cls: "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",   dot: "bg-green-500" },
  maintenance:    { label: "На ТО",          icon: Wrench,        cls: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",   dot: "bg-amber-500" },
  repair:         { label: "Ремонт",         icon: AlertTriangle, cls: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-400", dot: "bg-orange-500" },
  out_of_service: { label: "Выведен",        icon: XCircle,       cls: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",           dot: "bg-red-500" },
}

const ASSET_TYPE_FILTERS = [
  { code: "locomotive", label: "Локомотив", icon: Train, tone: "blue" },
  { code: "diesel", label: "Тепловоз", icon: Train, tone: "orange" },
  { code: "wagon", label: "Вагон-самосвал", icon: Container, tone: "purple" },
  { code: "tank_car", label: "Вагон-цистерна", icon: Container, tone: "cyan" },
  { code: "platform", label: "Платформа", icon: Container, tone: "emerald" },
  { code: "special_self_propelled", label: "Специальный самоходный подвижной состав", icon: Train, tone: "slate" },
] as const
const FILTER_TONE_CLASSES: Record<string, { soft: string; icon: string }> = {
  blue: { soft: "bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300", icon: "text-blue-600 dark:text-blue-400" },
  orange: { soft: "bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300", icon: "text-orange-600 dark:text-orange-400" },
  purple: { soft: "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300", icon: "text-purple-600 dark:text-purple-400" },
  cyan: { soft: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300", icon: "text-cyan-600 dark:text-cyan-400" },
  emerald: { soft: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300", icon: "text-emerald-600 dark:text-emerald-400" },
  slate: { soft: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300", icon: "text-slate-600 dark:text-slate-400" },
  amber: { soft: "bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300", icon: "text-amber-600 dark:text-amber-400" },
  violet: { soft: "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300", icon: "text-violet-600 dark:text-violet-400" },
  rose: { soft: "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300", icon: "text-rose-600 dark:text-rose-400" },
}

const SECTION_TYPE_LABELS: Record<string, string> = {
  department: "Подразделение",
  division: "Дирекция",
  section: "Участок",
  team: "Бригада",
}

function SectionFilterBranches({
  nodes,
  activeId,
  counts,
  onSelect,
}: {
  nodes: SectionTreeNode[]
  activeId: string
  counts: Record<string, number>
  onSelect: (id: string) => void
}) {
  if (!nodes.length) return null

  return (
    <div className="space-y-2 border-l border-slate-200 pl-3 dark:border-slate-700 sm:pl-4">
      {nodes.map((section) => {
        const active = activeId === section.id
        const Icon = section.unit_type === "department" || section.unit_type === "division"
          ? Building2
          : MapPin
        return (
          <div key={section.id} className="space-y-2">
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(section.id)}
              className={`group inline-flex max-w-full items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                active
                  ? "border-blue-500 bg-blue-600 text-white shadow-blue-200/70 dark:shadow-blue-950/50"
                  : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${active ? "text-blue-100" : "text-blue-500"}`} />
              <span className="min-w-0 truncate font-medium">{section.name}</span>
              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${
                active
                  ? "bg-white/20 text-white"
                  : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
              }`}>
                {counts[section.id] ?? 0}
              </span>
              <span className={`hidden text-[10px] sm:inline ${active ? "text-blue-100" : "text-slate-400"}`}>
                {SECTION_TYPE_LABELS[section.unit_type ?? "section"] ?? "Участок"}
              </span>
            </button>
            {section.children?.length ? (
              <SectionFilterBranches
                nodes={section.children}
                activeId={activeId}
                counts={counts}
                onSelect={onSelect}
              />
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

function PassportAndLinks({ assetId, canWrite, sections, types, onUpdated }: {
  assetId: string
  canWrite: boolean
  sections: SectionData[]
  types: AssetCatalogItem[]
  onUpdated: (asset?: ApiFixedAsset) => void
}) {
  const [asset, setAsset] = useState<ApiFixedAsset | null>(null)
  const [models, setModels] = useState<AssetModel[]>([])
  const [links, setLinks] = useState<AssetSourceLink[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [pickerSource, setPickerSource] = useState<"wialon" | "gtk" | null>(null)
  const [savingLink, setSavingLink] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const [assetResult, modelResult, linksResult] = await Promise.all([
        api.fixedAssets.get(assetId),
        api.fixedAssets.models({ limit: 1000, offset: 0 }),
        api.fixedAssets.links(assetId, true),
      ])
      setAsset(assetResult)
      setModels(modelResult.items)
      setLinks(linksResult.items)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Не удалось загрузить паспорт и связи.")
    } finally {
      setLoading(false)
    }
  }, [assetId])

  useEffect(() => { void load() }, [load])

  const update = (changes: Partial<ApiFixedAsset>) => {
    setAsset((current) => current ? { ...current, ...changes } : current)
  }
  const fieldCls = "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-white"
  const model = models.find((item) => item.id === asset?.model_id)
  const modelOptions = models.filter((item) => item.asset_type === asset?.asset_type)

  const savePassport = async () => {
    if (!asset) return
    if (!asset.inv_number.trim()) {
      setError("Инв. № обязателен.")
      return
    }
    setSaving(true)
    setError("")
    try {
      const original = await api.fixedAssets.get(assetId)
      if (asset.org_unit_id !== original.org_unit_id &&
          !window.confirm("Подтвердите изменение участка основного средства.")) return
      const updated = await api.fixedAssets.update(assetId, {
        asset_type: asset.asset_type,
        model_id: asset.model_id,
        number: asset.number?.trim() || null,
        serial_number: asset.serial_number?.trim() || null,
        inv_number: asset.inv_number.trim(),
        accounting_inv_number: asset.accounting_inv_number?.trim() || null,
        commissioned_at: asset.commissioned_at,
        year_built: asset.year_built,
        org_unit_id: asset.org_unit_id,
        decommissioned_at: asset.decommissioned_at,
      })
      setAsset(updated)
      onUpdated(updated)
    } catch (saveError) {
      setError(russianApiError(saveError, "Не удалось сохранить паспорт."))
    } finally {
      setSaving(false)
    }
  }

  const changeLink = async (source: AssetSource) => {
    const current = links.find((item) => item.source === source && item.status === "active")
    if (!current) {
      if (source === "wialon" || source === "gtk") {
        setError("")
        setPickerSource(source)
      }
      return
    }

    try {
      setError("")
      if (!window.confirm(`Отвязать источник «${sourceLabels[source]}»? История связи сохранится.`)) return
      await api.fixedAssets.unlinkSource(assetId, source)
      await refreshLinks()
      const updatedAsset = await api.fixedAssets.get(assetId)
      setAsset((currentAsset) => currentAsset ? {
        ...currentAsset,
        wialon_id: updatedAsset.wialon_id,
        gtk_id: updatedAsset.gtk_id,
      } : currentAsset)
      onUpdated(updatedAsset)
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "Не удалось изменить связь с источником.")
    }
  }

  const bindSelectedSource = async (selection: { externalId: string; externalName: string }) => {
    if (!pickerSource) return
    const source = pickerSource
    setSavingLink(true)
    setError("")
    try {
      const link = await api.fixedAssets.linkSource(assetId, {
        source,
        external_id: selection.externalId,
        external_name: selection.externalName,
      })
      setLinks((current) => [...current.filter((item) => item.id !== link.id), link])
      setPickerSource(null)
      try {
        const updatedAsset = await api.fixedAssets.get(assetId)
        setAsset((currentAsset) => currentAsset ? {
          ...currentAsset,
          wialon_id: updatedAsset.wialon_id,
          gtk_id: updatedAsset.gtk_id,
        } : currentAsset)
        onUpdated(updatedAsset)
      } catch (refreshError) {
        setError(refreshError instanceof Error
          ? `Связь сохранена, но не удалось обновить данные ОС: ${refreshError.message}`
          : "Связь сохранена, но не удалось обновить данные ОС.")
      }
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "Не удалось привязать объект к источнику.")
    } finally {
      setSavingLink(false)
    }
  }

  const refreshLinks = async () => {
    try {
      const updatedLinks = await api.fixedAssets.links(assetId, true)
      setLinks(updatedLinks.items)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Не удалось загрузить историю связей.")
    }
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 dark:border-blue-900 dark:bg-blue-950/20">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="font-semibold text-gray-900 dark:text-white">Паспорт</h3>
          {canWrite && asset && <Button size="sm" onClick={savePassport} disabled={loading || saving}>
            {saving ? "Сохранение..." : "Сохранить паспорт"}
          </Button>}
        </div>
        {loading && <p className="text-sm text-gray-500">Загрузка паспорта...</p>}
        {asset && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs text-gray-500">Тип
              <select className={fieldCls} value={asset.asset_type} disabled={!canWrite} onChange={(event) => {
                const nextType = event.target.value
                update({
                  asset_type: nextType,
                  ...(model && model.asset_type !== nextType ? { model_id: null } : {}),
                })
              }}>
                {types.map((item) => <option key={item.code} value={item.code}>{item.names.ru || item.code}</option>)}
              </select>
            </label>
            <label className="text-xs text-gray-500">Модель
              <select className={fieldCls} value={asset.model_id ?? ""} disabled={!canWrite} onChange={(event) => update({ model_id: event.target.value || null })}>
                <option value="">Не выбрана</option>
                {modelOptions.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                {model && !modelOptions.some((item) => item.id === model.id) && <option value={model.id}>{model.name}</option>}
              </select>
            </label>
            <label className="text-xs text-gray-500">Номер
              <input className={fieldCls} value={asset.number ?? ""} disabled={!canWrite} onChange={(event) => update({ number: event.target.value || null })}/>
            </label>
            <label className="text-xs text-gray-500">Серийный номер
              <input className={fieldCls} value={asset.serial_number ?? ""} disabled={!canWrite} onChange={(event) => update({ serial_number: event.target.value || null })}/>
            </label>
            <label className="text-xs text-gray-500">Инв. №
              <input className={fieldCls} value={asset.inv_number} disabled={!canWrite} onChange={(event) => update({ inv_number: event.target.value })}/>
              {asset.inv_number_is_provisional && <span className="mt-1 inline-block rounded bg-amber-100 px-2 py-0.5 text-amber-800 dark:bg-amber-950 dark:text-amber-300">временный</span>}
            </label>
            <label className="text-xs text-gray-500">Бухгалтерский инв. номер (1С)
              <input className={fieldCls} value={asset.accounting_inv_number ?? ""} disabled={!canWrite} onChange={(event) => update({ accounting_inv_number: event.target.value || null })}/>
            </label>
            <label className="text-xs text-gray-500">Дата ввода в эксплуатацию
              <input type="date" className={fieldCls} value={asset.commissioned_at ?? ""} disabled={!canWrite} onChange={(event) => update({ commissioned_at: event.target.value || null })}/>
            </label>
            <label className="text-xs text-gray-500">Год постройки
              <input type="number" min="1900" max={new Date().getFullYear()} className={fieldCls} value={asset.year_built ?? ""} disabled={!canWrite} onChange={(event) => update({ year_built: event.target.value ? Number(event.target.value) : null })}/>
            </label>
            <label className="text-xs text-gray-500">Участок
              <select className={fieldCls} value={asset.org_unit_id ?? ""} disabled={!canWrite} onChange={(event) => update({ org_unit_id: event.target.value || null })}>
                <option value="">Не указан</option>
                {sections.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
              </select>
            </label>
            <label className="text-xs text-gray-500">Дата списания
              <input type="date" className={fieldCls} value={asset.decommissioned_at ?? ""} disabled={!canWrite} onChange={(event) => update({ decommissioned_at: event.target.value || null })}/>
            </label>
          </div>
        )}
      </section>

      <section className="rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-gray-700 dark:bg-gray-800/40">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900 dark:text-white">Источники</h3>
          <button type="button" className="text-xs text-blue-700 underline dark:text-blue-300" onClick={() => void refreshLinks()}>Обновить историю</button>
        </div>
        <div className="space-y-3">
          {sourceOrder.map((source) => {
            const sourceLinks = links.filter((item) => item.source === source)
            const active = sourceLinks.find((item) => item.status === "active")
            return <div key={source} className="rounded-lg border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-900">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">{sourceLabels[source]}</p>
                  <p className="text-xs text-gray-500">{active ? `${active.external_name || "ID"} · ${active.external_id}` : "Не привязан"}</p>
                </div>
                {source !== "wialon" && source !== "gtk" && !active
                  ? <Button size="sm" variant="outline" disabled title="Интеграция появится позже">Скоро</Button>
                  : canWrite && (active || source === "wialon" || source === "gtk")
                    ? <Button size="sm" variant="outline" onClick={() => void changeLink(source)}>{active ? "Отвязать" : "Привязать"}</Button>
                    : null}
              </div>
              {sourceLinks.length > 0 && <ul className="mt-2 space-y-1 border-t border-gray-100 pt-2 text-xs text-gray-500 dark:border-gray-800">
                {sourceLinks.map((item) => <li key={item.id}>
                  {item.external_name || item.external_id} · {item.status === "active" ? "активна" : "завершена"} · {new Date(item.linked_at).toLocaleString("ru-RU")}
                </li>)}
              </ul>}
            </div>
          })}
        </div>
      </section>
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {pickerSource && (
        <SourceAssetPickerDialog
          key={pickerSource}
          source={pickerSource}
          open
          saving={savingLink}
          onOpenChange={(open) => {
            if (!open) setPickerSource(null)
          }}
          onSelect={(selection) => void bindSelectedSource(selection)}
        />
      )}
    </div>
  )
}

const sourceOrder: AssetSource[] = ["wialon", "gtk", "vesavoy", "onec"]
const sourceLabels: Record<AssetSource, string> = {
  wialon: "Wialon",
  gtk: "GTK",
  vesavoy: "Весовой",
  onec: "1С",
}

/* ════════════════════════════════════════
   Modals
════════════════════════════════════════ */

/* ════════════════════════════════════════
   View and edit modal
════════════════════════════════════════ */
function AssetModal({ asset, onClose, onSave, onDelete, sections, sectionsData, types, statuses, canWrite, canApproveOpening, currentUserId, onUpdated }: {
  asset: FixedAsset
  onClose: () => void
  onSave: (a: FixedAsset) => void
  onDelete?: (a: FixedAsset) => void
  sections: string[]
  sectionsData: SectionData[]
  types: AssetCatalogItem[]
  statuses: AssetCatalogItem[]
  canWrite: boolean
  canApproveOpening: boolean
  currentUserId: string | undefined
  onUpdated: (asset?: ApiFixedAsset) => void
}) {
  const [editing,      setEditing]      = useState(false)
  const [commDate,     setCommDate]     = useState(asset.commDate)
  const [status,       setStatus]       = useState(asset.status)
  const [depot,        setDepot]        = useState(asset.depot)
  const [lastMaint,    setLastMaint]    = useState(asset.lastMaint)
  const [nextMaint,    setNextMaint]    = useState(asset.nextMaint)
  const [initialCost,  setInitialCost]  = useState(asset.initialCost)
  const [owner,        setOwner]        = useState(asset.owner)
  const [wialonId, setWialonId] = useState(asset.wialonId ?? "")
  const [unitSearch, setUnitSearch] = useState("")
  const [availableUnits, setAvailableUnits] = useState<WialonUnit[]>([])
  const [wialonDetail, setWialonDetail] = useState<WialonUnitDetail | null>(null)
  const [unitLoadError, setUnitLoadError] = useState("")
  const [gtkDetail, setGtkDetail] = useState<GtkFixedAssetDetail | null>(null)
  const [gtkLoadState, setGtkLoadState] = useState<"loading" | "linked" | "unlinked" | "error">("loading")
  const [openingBalances, setOpeningBalances] = useState<WagonMileageOpening[]>([])
  const [mileageSummary, setMileageSummary] = useState<WagonMileageSummary | null>(null)
  const [mileageLocale, setMileageLocale] = useState<WagonMileageLocale>("ru")
  const [openingMileage, setOpeningMileage] = useState("")
  const [openingEffectiveAt, setOpeningEffectiveAt] = useState("")
  const [openingNote, setOpeningNote] = useState("")
  const [openingBusy, setOpeningBusy] = useState(false)
  const [openingError, setOpeningError] = useState("")
  const mileageLabels = wagonMileageText[mileageLocale]
  const mileageDateLocale = mileageLocale === "ru"
    ? "ru-RU"
    : mileageLocale === "uz-Cyrl"
      ? "uz-Cyrl-UZ"
      : "uz-Latn-UZ"

  const refreshOpeningBalances = useCallback(async () => {
    const [openings, summary] = await Promise.all([
      api.wagonMileage.openings({ asset_id: asset.id, limit: 20 }),
      api.wagonMileage.summary(asset.id, { limit: 20 }),
    ])
    setOpeningBalances(openings.items)
    setMileageSummary(summary)
  }, [asset.id])

  useEffect(() => {
    if (asset.assetType !== "wagon") return
    let active = true
    refreshOpeningBalances()
      .catch(() => { if (active) setOpeningError(mileageLabels.loadError) })
    return () => { active = false }
  }, [asset.assetType, asset.id, mileageLabels.loadError, refreshOpeningBalances])

  useEffect(() => {
    let active = true
    api.wialon.listUnits({ linked: false, limit: 1000, offset: 0 })
      .then((response) => { if (active) setAvailableUnits(response.items) })
      .catch(() => { if (active) setUnitLoadError("Не удалось загрузить список свободных единиц Wialon.") })
    if (asset.wialonId) {
      api.wialon.getUnit(asset.wialonId)
        .then((detail) => { if (active) setWialonDetail(detail) })
        .catch(() => { if (active) setUnitLoadError("Не удалось загрузить сведения Wialon.") })
    }
    return () => { active = false }
  }, [asset.wialonId])

  useEffect(() => {
    let active = true
    api.fixedAssets.get(asset.id)
      .then((fixedAsset) => {
        if (!active) return
        if (!fixedAsset.gtk_id) {
          setGtkLoadState("unlinked")
          return
        }
        return api.gtk.fixedAssetDetail(asset.id)
          .then((detail) => {
            if (active) {
              setGtkDetail(detail)
              setGtkLoadState("linked")
            }
          })
      })
      .catch(() => {
        if (active) setGtkLoadState("error")
      })
    return () => { active = false }
  }, [asset.id])

  const st = statusConfig[status] || { label: asset.statusLabel || status, icon: CheckCircle, cls: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300", dot: "bg-blue-500" }
  const typeLabels: Record<string, { label: string; gradient: string; Icon: React.ElementType }> = {
    locomotive: { label: "Локомотив", gradient: "bg-gradient-to-r from-blue-600 to-blue-700", Icon: Train },
    diesel:     { label: "Тепловоз",  gradient: "bg-gradient-to-r from-orange-600 to-orange-700", Icon: Train },
    wagon:      { label: "Вагон",     gradient: "bg-gradient-to-r from-purple-600 to-purple-700", Icon: Container },
    tank_car:   { label: "Вагон-цистерна", gradient: "bg-gradient-to-r from-purple-600 to-purple-700", Icon: Container },
    platform:   { label: "Платформа", gradient: "bg-gradient-to-r from-green-600 to-green-700", Icon: Container },
    special_self_propelled: { label: "Специальный самоходный подвижной состав", gradient: "bg-gradient-to-r from-gray-600 to-gray-700", Icon: Train },
  }
  const typeInfo = typeLabels[asset.assetType] || {
    label: asset.assetTypeLabel || asset.assetType,
    gradient: "bg-gradient-to-r from-gray-600 to-gray-700",
    Icon: Container,
  }
  const matchingUnits = availableUnits.filter((unit) =>
    `${unit.name} ${unit.unit_id}`.toLocaleLowerCase().includes(unitSearch.trim().toLocaleLowerCase()),
  )
  const handleModalUpdated = (updatedAsset?: ApiFixedAsset) => {
    onUpdated(updatedAsset)
    void (updatedAsset ? Promise.resolve(updatedAsset) : api.fixedAssets.get(asset.id)).then(async (current) => {
      setWialonId(current.wialon_id ?? "")
      if (current.wialon_id) {
        try {
          setWialonDetail(await api.wialon.getUnit(current.wialon_id))
        } catch {
          setUnitLoadError("Не удалось обновить сведения Wialon.")
        }
      } else {
        setWialonDetail(null)
      }
      if (current.gtk_id) {
        try {
          setGtkDetail(await api.gtk.fixedAssetDetail(asset.id))
          setGtkLoadState("linked")
        } catch {
          setGtkLoadState("error")
        }
      } else {
        setGtkDetail(null)
        setGtkLoadState("unlinked")
      }
    }).catch(() => {
      setGtkLoadState("error")
      setUnitLoadError("Не удалось обновить связь с источником.")
    })
  }

  const handleSave = () => {
    onSave({ ...asset, commDate, status, depot, lastMaint, nextMaint, initialCost, owner, wialonId: wialonId || null })
    setEditing(false)
  }

  const submitOpening = async () => {
    const mileageValue = Number(openingMileage)
    if (!Number.isFinite(mileageValue) || mileageValue < 0 || !openingEffectiveAt) {
      setOpeningError(mileageLabels.enterValues)
      return
    }
    setOpeningBusy(true)
    setOpeningError("")
    try {
      const created = await api.wagonMileage.submitOpening({
        asset_id: asset.id,
        mileage_km: openingMileage,
        effective_at: new Date(openingEffectiveAt).toISOString(),
        note: openingNote.trim() || undefined,
      })
      setOpeningBalances((current) => [created, ...current].slice(0, 20))
      setOpeningMileage("")
      setOpeningEffectiveAt("")
      setOpeningNote("")
      onUpdated()
      try {
        await refreshOpeningBalances()
      } catch {
        setOpeningError(mileageLabels.submittedHistoryError)
      }
    } catch (error) {
      setOpeningError(russianApiError(error, mileageLabels.submitError))
    } finally {
      setOpeningBusy(false)
    }
  }

  const approveOpening = async (openingId: string) => {
    setOpeningBusy(true)
    setOpeningError("")
    try {
      const approved = await api.wagonMileage.approveOpening(openingId)
      setOpeningBalances((current) =>
        current.map((item) => item.id === openingId ? approved : item)
      )
      onUpdated()
      try {
        await refreshOpeningBalances()
      } catch {
        setOpeningError(mileageLabels.approvedHistoryError)
      }
    } catch (error) {
      setOpeningError(russianApiError(error, mileageLabels.approveError))
    } finally {
      setOpeningBusy(false)
    }
  }

  const fieldCls = (edit: boolean) =>
    edit
      ? "w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
      : "w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-800/60 rounded-lg text-gray-700 dark:text-gray-300 border border-transparent"

  const selCls = fieldCls(true) + " appearance-none pr-8 cursor-pointer"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className={`flex items-center justify-between px-6 py-4 rounded-t-2xl ${typeInfo.gradient} text-white flex-shrink-0`}>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              <typeInfo.Icon className="w-5 h-5"/>
            </div>
            <div>
              <p className="text-xs opacity-80 font-medium">
                {asset.assetTypeLabel || typeInfo.label} {asset.series && `· ${asset.series}`}
              </p>
              <p className="text-lg font-bold leading-tight">{asset.name}</p>
              {asset.invNumber && <p className="text-xs opacity-70">Инв. № {asset.invNumber}</p>}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors">
            <X className="w-5 h-5"/>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

          {/* Series and depot summary */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3 text-center">
              <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-1">Серия</p>
              <p className="font-bold text-sm text-gray-900 dark:text-white">{asset.series}</p>
            </div>
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3 text-center">
              <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-1">Год постройки</p>
              <p className="font-bold text-sm text-gray-900 dark:text-white">{asset.yearBuilt}</p>
            </div>
            <div className="rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-3 text-center">
              <p className="text-[10px] text-gray-400 uppercase tracking-widest mb-1">Пробег (км)</p>
              <p className="font-bold text-sm text-gray-900 dark:text-white">—</p>
            </div>
          </div>

          <PassportAndLinks
            assetId={asset.id}
            canWrite={canWrite}
            sections={sectionsData}
            types={types}
            onUpdated={handleModalUpdated}
          />

          {/* Highlighted commissioning date */}
          <div className="rounded-xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 p-4">
            <div className="flex items-center gap-2 mb-2">
              <CalendarDays className="w-4 h-4 text-blue-600 dark:text-blue-400"/>
              <p className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wide">
                Дата ввода в эксплуатацию
              </p>
            </div>
            {editing ? (
              <input type="text" value={commDate} onChange={e => setCommDate(e.target.value)}
                placeholder="ДД.ММ.ГГГГ"
                className="w-full border-2 border-blue-300 dark:border-blue-700 rounded-lg px-3 py-2 text-sm font-semibold bg-white dark:bg-gray-800 text-blue-700 dark:text-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-500"/>
            ) : (
              <p className="text-xl font-bold text-blue-700 dark:text-blue-300">{commDate || "—"}</p>
            )}
          </div>

          {/* Main fields */}
          <div className="grid grid-cols-2 gap-4">

            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Статус</p>
              {editing ? (
                <div className="relative">
                  <select value={status} onChange={e => setStatus(e.target.value as AssetStatus)} className={selCls}>
                    
                    
                    
                    
                  {statuses.map((item) => <option key={item.code} value={item.code}>{item.names.ru || item.code}</option>)}</select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"/>
                </div>
              ) : (
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-lg ${st.cls}`}>
                  <st.icon className="w-3.5 h-3.5"/>{asset.statusLabel || st.label}
                </span>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Владелец</p>
              {editing ? (
                <input value={owner} onChange={e => setOwner(e.target.value)} className={fieldCls(true)}/>
              ) : (
                <p className={fieldCls(false)}>{owner}</p>
              )}
            </div>

            <div className="col-span-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Депо / участок</p>
              {editing ? (
                <div className="relative">
                  <select value={depot} onChange={e => setDepot(e.target.value)} className={selCls}>
                    {[...new Set([...sections, depot].filter(Boolean))].sort().map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"/>
                </div>
              ) : (
                <p className={fieldCls(false)}>{depot}</p>
              )}
            </div>

            <div className="col-span-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Wialon</p>
              {editing ? (
                <div className="space-y-2">
                  <Input value={unitSearch} onChange={(event) => setUnitSearch(event.target.value)} placeholder="Поиск по названию или ID Wialon"/>
                  <select value={wialonId} onChange={(event) => setWialonId(event.target.value)} className={selCls}>
                    <option value="">Не привязан / Отвязать</option>
                    {asset.wialonId && !availableUnits.some((unit) => unit.unit_id === asset.wialonId) && (
                      <option value={asset.wialonId}>{asset.wialonId} (текущая привязка)</option>
                    )}
                    {matchingUnits.map((unit) => (
                      <option key={unit.unit_id} value={unit.unit_id}>{unit.name} · {unit.unit_id}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <p className={fieldCls(false)}>{asset.wialonId || "Не привязан"}</p>
              )}
              {unitLoadError && <p role="alert" className="mt-1 text-xs text-red-600">{unitLoadError}</p>}
            </div>

            {asset.wialonId && (
              <div className="col-span-2 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/20 p-3">
                <p className="text-xs font-semibold text-blue-700 dark:text-blue-300 mb-2">Данные Wialon</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <p>Пробег: <b>{(wialonDetail?.cnm ?? asset.wialonMileage) || "—"} км</b></p>
                  <p>Моточасы: <b>{(wialonDetail?.cneh ?? asset.engineHours) || "—"}</b></p>
                  <p>Скорость: <b>{(wialonDetail?.speed ?? asset.speed) || "—"} км/ч</b></p>
                  <p>Последнее сообщение: <b>{wialonDetail?.last_message_at ? new Date(wialonDetail.last_message_at).toLocaleString("ru-RU") : asset.lastMessageAt ? new Date(asset.lastMessageAt).toLocaleString("ru-RU") : "—"}</b></p>
                </div>
                {wialonDetail?.suspect_absolute && <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">⚠ Подозрительное значение счётчика</p>}
              </div>
            )}

            <div className="col-span-2 rounded-xl border border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/50 p-3">
              <p className="text-xs font-semibold text-slate-700 dark:text-gray-200 mb-2">Данные GTK</p>
              {gtkLoadState === "loading" && <p className="text-xs text-gray-500">Загрузка данных GTK…</p>}
              {gtkLoadState === "error" && <p role="alert" className="text-xs text-red-600 dark:text-red-400">Не удалось загрузить данные GTK.</p>}
              {gtkLoadState === "unlinked" && <p className="text-xs text-gray-500">Объект не привязан к GTK.</p>}
              {gtkDetail && (
                <div className="space-y-3 text-xs text-gray-700 dark:text-gray-300">
                  <p>
                    <span className="text-gray-500">GTK ID:</span>{" "}
                    <b>{gtkDetail.gtk_id}</b>
                    {" · "}
                    {gtkDetail.kind === "locomotive" ? "Локомотив" : "Вагон"}
                    {" · "}
                    <b>{gtkDetail.gtk_object.name || "—"}</b>
                  </p>
                  <div>
                    <p className="font-semibold mb-1">Текущий состав</p>
                    {gtkDetail.current_trains.length === 0 ? (
                      <p className="text-gray-500">Сейчас не входит в состав.</p>
                    ) : gtkDetail.current_trains.map((train) => (
                      <p key={train.gtk_id}>
                        {train.number || train.title || `Состав ${train.gtk_id}`} · {train.carriages.length} ваг.
                      </p>
                    ))}
                  </div>
                  {gtkDetail.kind === "carriage" && (
                    <div>
                      <p className="font-semibold mb-1">Последние начисления пробега</p>
                      {gtkDetail.recent_mileage_logs.length === 0 ? (
                        <p className="text-gray-500">Начислений пока нет.</p>
                      ) : (
                        <ul className="space-y-1">
                          {gtkDetail.recent_mileage_logs.map((log) => (
                            <li key={log.id}>
                              {Number(log.km).toLocaleString("ru-RU")} км · состав {log.train_gtk_id}
                              {" · "}
                              {new Date(log.period_from).toLocaleDateString("ru-RU")}–{new Date(log.period_to).toLocaleDateString("ru-RU")}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Номер вагона</p>
              {editing ? (
                <input value={initialCost} onChange={e => setInitialCost(e.target.value)} className={fieldCls(true)} placeholder="33-9909"/>
              ) : (
                <p className={fieldCls(false)}>{initialCost}</p>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
                {asset.assetType === "wagon" ? mileageLabels.summary : "Пробег из источника НейроТОиР (км)"}
              </p>
              <p className={fieldCls(false)}>
                {asset.assetType === "wagon"
                  ? mileageSummary?.projected_km ?? mileageLabels.noOpening
                  : "—"}
              </p>
              {asset.assetType === "wagon" && mileageSummary && (
                <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                  <p>{mileageLabels.confirmed}: {mileageSummary.confirmed_km} км</p>
                  <p>{mileageLabels.estimated}: {mileageSummary.estimated_km} км</p>
                  <p>{mileageLabels.held}: {mileageSummary.held_km} км</p>
                </div>
              )}
              {asset.assetType === "wagon" && (
                <div className="mt-3 space-y-2">
                  <label className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                    <span>Til / Тил / Язык</span>
                    <select
                      value={mileageLocale}
                      onChange={(event) => setMileageLocale(event.target.value as WagonMileageLocale)}
                      className="rounded border border-gray-300 bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-800"
                    >
                      <option value="uz-Latn">O&apos;zbekcha</option>
                      <option value="uz-Cyrl">Ўзбекча</option>
                      <option value="ru">Русский</option>
                    </select>
                  </label>
                  <p className="text-xs font-medium text-gray-700 dark:text-gray-300">{mileageLabels.history}</p>
                  {mileageSummary?.items.map((entry) => (
                    <div key={entry.id} className="rounded-lg bg-gray-50 px-3 py-2 text-xs dark:bg-gray-800">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span>{entry.classification} · {entry.distance_km} км</span>
                        <span>
                          {new Date(entry.period_from).toLocaleString(mileageDateLocale)} –{" "}
                          {new Date(entry.period_to).toLocaleString(mileageDateLocale)}
                        </span>
                      </div>
                      {entry.classification === "HELD" && (
                        <p className="mt-1 text-amber-700 dark:text-amber-300">
                          {String(entry.calculation_details.reason ?? "unknown")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {asset.assetType !== "wagon" && (
                <p className="mt-1 text-[10px] text-gray-500">
                  Старое значение не показывается до подключения журнала пробега.
                </p>
              )}
              {(asset.assetType === "locomotive" || asset.assetType === "diesel") && asset.wialonOnline && asset.wialonLastSync && (
                <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 flex items-center gap-1">
                  <Radio className="w-3 h-3"/> Актуальные данные Wialon · обновлено {new Date(asset.wialonLastSync).toLocaleString("ru-RU")}
                </p>
              )}
              {asset.assetType === "wagon" && (
                <div className="mt-3 space-y-3">
                  {canWrite && (
                    <div className="grid gap-2 rounded-lg border border-gray-200 p-3 dark:border-gray-700">
                      <p className="text-xs font-medium text-gray-700 dark:text-gray-300">{mileageLabels.request}</p>
                      <input
                        aria-label={mileageLabels.mileage}
                        type="number"
                        min="0"
                        step="0.01"
                        value={openingMileage}
                        onChange={(event) => setOpeningMileage(event.target.value)}
                        className={fieldCls(true)}
                      />
                      <input
                        aria-label={mileageLabels.effective}
                        type="datetime-local"
                        value={openingEffectiveAt}
                        onChange={(event) => setOpeningEffectiveAt(event.target.value)}
                        className={fieldCls(true)}
                      />
                      <input
                        aria-label={mileageLabels.note}
                        value={openingNote}
                        onChange={(event) => setOpeningNote(event.target.value)}
                        maxLength={2000}
                        placeholder={mileageLabels.note}
                        className={fieldCls(true)}
                      />
                      <Button size="sm" onClick={() => void submitOpening()} disabled={openingBusy}>
                        {openingBusy ? mileageLabels.sending : mileageLabels.submit}
                      </Button>
                    </div>
                  )}
                  {openingBalances.map((opening) => (
                    <div key={opening.id} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 px-3 py-2 text-xs dark:bg-gray-800">
                      <span>
                        {opening.mileage_km} км · {new Date(opening.effective_at).toLocaleDateString("ru-RU")} · {
                          opening.status === "pending" ? mileageLabels.pending :
                          opening.status === "approved" ? mileageLabels.approved :
                          opening.status === "superseded" ? mileageLabels.superseded : mileageLabels.rejected
                        }
                      </span>
                      {opening.status === "pending" && canApproveOpening && opening.created_by !== currentUserId && (
                        <Button size="sm" onClick={() => void approveOpening(opening.id)} disabled={openingBusy}>
                          {mileageLabels.approve}
                        </Button>
                      )}
                      {opening.status === "pending" && canApproveOpening && opening.created_by === currentUserId && (
                        <span className="text-[10px] text-gray-500">{mileageLabels.otherAdmin}</span>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {openingError && asset.assetType === "wagon" && (
                <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">{openingError}</p>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Последнее ТО</p>
              {editing ? (
                <input value={lastMaint} onChange={e => setLastMaint(e.target.value)} className={fieldCls(true)} placeholder="ДД.ММ.ГГГГ"/>
              ) : (
                <p className={fieldCls(false)}>{lastMaint}</p>
              )}
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Следующее ТО</p>
              {editing ? (
                <input value={nextMaint} onChange={e => setNextMaint(e.target.value)} className={fieldCls(true)} placeholder="ДД.ММ.ГГГГ"/>
              ) : (
                <p className={fieldCls(false)}>{nextMaint}</p>
              )}
            </div>

          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 flex-shrink-0 rounded-b-2xl">
          <span className="text-xs text-gray-400">Инв. №: <span className="font-mono font-semibold text-gray-600 dark:text-gray-300">{asset.invNumber}</span></span>
          <div className="flex gap-3 items-center">
            {onDelete && (
              <Button
                type="button"
                variant="outline"
                className="gap-2 text-red-600 border-red-200 hover:bg-red-50 hover:border-red-300 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-950/50"
                onClick={() => {
                  if (confirm(`Удалить оборудование «${asset.name}» из реестра? Это действие нельзя отменить.`)) {
                    onDelete(asset)
                  }
                }}
              >
                <Trash2 className="w-4 h-4"/> Удалить
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>Закрыть</Button>
            {!editing && canWrite ? (
              <Button className="gap-2 bg-blue-600 hover:bg-blue-700" onClick={() => setEditing(true)}>
                <Pencil className="w-4 h-4"/> Редактировать
              </Button>
            ) : editing && canWrite ? (
              <Button className="gap-2 bg-green-600 hover:bg-green-700" onClick={handleSave}>
                <Save className="w-4 h-4"/> Сохранить
              </Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════
   New asset modal
════════════════════════════════════════ */
function AddAssetModal({ onClose, onSave, sections, types, statuses, wialonUnit }: {
  onClose: () => void
  onSave: (a: FixedAsset, wialonUnit?: WialonUnit) => void
  sections: string[]
  types: AssetCatalogItem[]
  statuses: AssetCatalogItem[]
  wialonUnit?: WialonUnit
}) {
  const [assetType,   setAssetType]   = useState<AssetType>(wialonUnit ? "" : types[0]?.code || "locomotive")
  const [name,        setName]        = useState(wialonUnit?.name ?? "")  // Main asset name
  const [series,      setSeries]      = useState("")
  const [depot,       setDepot]       = useState(sections[0] ?? "")
  const [commDate,    setCommDate]    = useState("")
  const [yearBuilt,   setYearBuilt]   = useState("")
  const [initialCost, setInitialCost] = useState("")
  const [invNumber,   setInvNumber]   = useState(wialonUnit ? `WIALON-${wialonUnit.unit_id}` : "")  // Inventory number
  const [owner,       setOwner]       = useState("РЖД")
  const [error,       setError]       = useState("")
  const [wialonId, setWialonId] = useState(wialonUnit?.unit_id ?? "")
  const [unitSearch, setUnitSearch] = useState("")
  const [availableUnits, setAvailableUnits] = useState<WialonUnit[]>([])
  const [unitLoadError, setUnitLoadError] = useState("")
  const selectableTypes = wialonUnit
    ? types.filter((item) => ["locomotive", "diesel", "wagon"].includes(item.code))
    : types

  useEffect(() => {
    if (wialonUnit) return
    let active = true
    api.wialon.listUnits({ linked: false, limit: 1000, offset: 0 })
      .then((response) => { if (active) setAvailableUnits(response.items) })
      .catch(() => { if (active) setUnitLoadError("Не удалось загрузить список свободных единиц Wialon.") })
    return () => { active = false }
  }, [wialonUnit])

  useEffect(() => {
    if (wialonUnit) return
    if (types.length && !types.some((item) => item.code === assetType)) setAssetType(types[0].code)
  }, [types, assetType, wialonUnit])
  const matchingUnits = availableUnits.filter((unit) =>
    `${unit.name} ${unit.unit_id}`.toLocaleLowerCase().includes(unitSearch.trim().toLocaleLowerCase()),
  )

  const handleSave = () => {
    if (!name.trim() || !invNumber.trim() || (!wialonUnit && !commDate.trim())) {
      setError(wialonUnit
        ? "Заполните обязательные поля: Инв. № и Наименование"
        : "Заполните обязательные поля: Инв. №, Наименование, Дата ввода")
      return
    }
    if (wialonUnit && assetType !== "locomotive" && assetType !== "diesel" && assetType !== "wagon") {
      setError("Выберите тип основного средства.")
      return
    }
    // Generate a unique ID.
    const generatedId = `${assetType === "locomotive" ? "LOC" : assetType === "diesel" ? "DSL" : "WAG"}-${Date.now()}`
    const newAsset: FixedAsset = {
      id: generatedId,
      name: name.trim(),
      assetType,
      series,
      depot,
      sectionId: null,
      status: statuses.find((item) => item.behavior === "operational")?.code || statuses[0]?.code || "operational",
      commDate: commDate.trim(),
      yearBuilt,
      mileage: "0",
      lastMaint: "—",
      nextMaint: "—",
      invNumber: invNumber.trim(),
      initialCost,
      owner,
      wialonId: wialonId || null,
      source: "toir",
      unitId: wialonId || null,
      wialonMileage: String(wialonUnit?.cnm ?? ""),
      engineHours: String(wialonUnit?.cneh ?? ""),
      speed: String(wialonUnit?.speed ?? ""),
      lastMessageAt: wialonUnit?.last_message_at ?? null,
      suspectAbsolute: wialonUnit?.suspect_absolute ?? false,
      orgUnitId: null,
    }
    onSave(newAsset, wialonUnit)
  }

  const lbl = "block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1"
  const inp = "w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
  const sel = inp + " appearance-none pr-8 cursor-pointer"

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden">

        <div className="flex items-center justify-between px-6 py-4 bg-gradient-to-r from-green-600 to-green-700 text-white">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center">
              <Plus className="w-5 h-5"/>
            </div>
            <div>
              <p className="text-xs text-green-200">{wialonUnit ? "Создание из Wialon" : "Основные средства"}</p>
              <p className="text-base font-bold">Добавить новый объект ОС</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/20 transition-colors">
            <X className="w-5 h-5"/>
          </button>
        </div>

        <div className="p-6 space-y-4">
          {/* Type */}
          <div>
            <p className={lbl}>Тип объекта</p>
            <select required value={assetType} onChange={(event) => setAssetType(event.target.value)} className={sel}>
              {wialonUnit && <option value="" disabled>Выберите тип</option>}
              {selectableTypes.map((item) => <option key={item.code} value={item.code}>{item.names.ru || item.code}</option>)}
            </select>
            <div className="flex flex-wrap gap-2">
              {selectableTypes.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setAssetType(item.code)}
                  className={`rounded-lg border-2 px-3 py-2 text-sm font-semibold transition-all ${
                    assetType === item.code
                      ? "border-blue-500 bg-blue-50 text-blue-700 dark:border-blue-600 dark:bg-blue-950 dark:text-blue-300"
                      : "border-gray-200 text-gray-500 dark:border-gray-700"
                  }`}
                >
                  {item.names.ru || item.code}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={lbl}>Наименование (номер) <span className="text-red-500">*</span></label>
            <input value={name} onChange={e => setName(e.target.value)} className={inp} placeholder="Вагон-самосвал 12345 / ЧС7-042"/>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Серия / Модель</label>
              <input value={series} onChange={e => setSeries(e.target.value)} className={inp} placeholder="ЧС7, 61-4440..."/>
            </div>
            <div>
              <label className={lbl}>Инв. №</label>
              <input value={invNumber} onChange={e => setInvNumber(e.target.value)} className={inp} placeholder="ОС-12345"/>
            </div>
          </div>

          {/* Required commissioning date */}
          <div className="rounded-xl border-2 border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 p-3">
            <label className="flex items-center gap-2 text-xs font-bold text-blue-700 dark:text-blue-400 mb-2">
            <CalendarDays className="w-3.5 h-3.5"/> Дата ввода в эксплуатацию {!wialonUnit && <span className="text-red-500">*</span>}
            </label>
            <input value={commDate} onChange={e => setCommDate(e.target.value)} className={inp + " border-blue-300 dark:border-blue-700 focus:ring-blue-500 font-semibold"} placeholder="ДД.ММ.ГГГГ"/>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={lbl}>Год постройки</label>
              <input value={yearBuilt} onChange={e => setYearBuilt(e.target.value)} className={inp} placeholder="2015"/>
            </div>
            <div>
              <label className={lbl}>Первоначальная стоимость (сум)</label>
                <input type="number" min="0" step="0.01" value={initialCost} onChange={e => setInitialCost(e.target.value)} className={inp}/>
            </div>
          </div>

          <div>
            <label className={lbl}>Депо / Участок</label>
            <div className="relative">
              <select value={depot} onChange={e => setDepot(e.target.value)} className={sel}>
                {sections.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none"/>
            </div>
          </div>

          <div>
            <label className={lbl}>Wialon (необязательно)</label>
            {wialonUnit ? (
              <Input value={`${wialonUnit.name} · ${wialonUnit.unit_id}`} readOnly />
            ) : (
              <div className="space-y-2">
                <Input value={unitSearch} onChange={(event) => setUnitSearch(event.target.value)} placeholder="Поиск по названию или ID Wialon"/>
                <select value={wialonId} onChange={(event) => setWialonId(event.target.value)} className={sel}>
                  <option value="">Не привязан</option>
                  {matchingUnits.map((unit) => (
                    <option key={unit.unit_id} value={unit.unit_id}>{unit.name} · {unit.unit_id}</option>
                  ))}
                </select>
              </div>
            )}
            {unitLoadError && <p role="alert" className="mt-1 text-xs text-red-600">{unitLoadError}</p>}
          </div>

          <div>
            <label className={lbl}>Владелец</label>
            <input value={owner} onChange={e => setOwner(e.target.value)} className={inp} placeholder="РЖД, ФПК..."/>
          </div>

          {error && <p className="text-sm text-red-500 font-medium">{error}</p>}
        </div>

        <div className="flex justify-end gap-3 px-6 py-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
          <Button variant="outline" onClick={onClose}>Отмена</Button>
          <Button className="gap-2 bg-green-600 hover:bg-green-700" onClick={handleSave}>
            <Save className="w-4 h-4"/> Добавить ОС
          </Button>
        </div>
      </div>
    </div>
  )
}

/* ════════════════════════════════════════
   Page
════════════════════════════════════════ */
function apiDate(value: string): string | null {
  const normalized = value.trim()
  if (!normalized || normalized === "—") return null
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(normalized)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : normalized
}

const SOURCE_LABELS: Record<UnifiedAsset["source"], string> = {
  toir: "НейроТОиР",
  wialon: "Wialon",
  gtk: "ГТК",
  both: "НейроТОиР + Wialon",
  toir_gtk: "НейроТОиР + ГТК",
  toir_wialon_gtk: "НейроТОиР + Wialon + ГТК",
}

const SOURCE_BADGES: Record<UnifiedAsset["source"], string> = {
  toir: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
  wialon: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300",
  gtk: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  both: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  toir_gtk: "bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300",
  toir_wialon_gtk: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
}

// Rows that exist only in an external system have no TOIR asset to open or select.
const isExternalOnly = (source: UnifiedAsset["source"]) => source === "wialon" || source === "gtk"

// Real odometer value, or "—" when the source has none (empty / non-numeric).
const formatKm = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—"
  const n = Number(value)
  return Number.isFinite(n) ? n.toLocaleString("ru-RU", { maximumFractionDigits: 2 }) : "—"
}

function fromUnified(r: UnifiedAsset): FixedAsset {
  return {
    id:               r.asset_id ?? (r.gtk_id != null ? `gtk:${r.gtk_kind ?? "obj"}:${r.gtk_id}` : `wialon:${r.unit_id ?? r.name}`),
    name:             r.name,
    assetType:        r.asset_type ?? "",
    series:           r.series ?? "",
    depot:            r.section ?? "",
    sectionId:        r.section_id,
    status:           r.status ?? "",
    commDate:         "",
    yearBuilt:        "",
    mileage:          String(r.mileage ?? ""),
    lastMaint:        "",
    nextMaint:        "",
    invNumber:        r.inv_number ?? "",
    initialCost:      "",
    owner:            "",
    wialonId:         r.unit_id,
    wialonLastSync:   r.last_message_at,
    wialonOnline:     r.is_online,
    source:           r.source,
    unitId:           r.unit_id,
    wialonMileage:    String(r.wialon_cnm ?? ""),
    engineHours:      String(r.wialon_cneh ?? ""),
    speed:            String(r.speed ?? ""),
    lastMessageAt:    r.last_message_at,
    suspectAbsolute:  r.suspect_absolute,
    orgUnitId:         r.org_unit_id,
    number:            "",
    modelId:           null,
    serialNumber:      "",
    accountingInvNumber: "",
    commissionedAt:    null,
    decommissionedAt:  null,
  }
}

function toRow(
  a: FixedAsset
): FixedAssetUpdate & Pick<FixedAssetCreate, "inv_number" | "name" | "asset_type"> {
  return {
    inv_number:   a.invNumber,
    name:         a.name,
    asset_type:   a.assetType,
    series:       a.series || null,
    depot:        a.depot || null,
    section_id:   a.sectionId,
    org_unit_id:  a.orgUnitId,
    status:       a.status,
    comm_date:    apiDate(a.commDate),
    year_built:   a.yearBuilt ? Number(a.yearBuilt) : null,
    last_maint_date: apiDate(a.lastMaint),
    next_maint_date: apiDate(a.nextMaint),
    initial_cost: a.initialCost ? Number(a.initialCost) : null,
    owner:        a.owner || null,
    wialon_id:    a.wialonId,
  }
}

const PAGE_SIZE_OPTIONS = [25, 50, 100, 200]
type SortOrder = "asc" | "desc"
type ConnectionFilter = "" | "online" | "offline" | "no_unit"

// UI label -> backend sort field (UNIFIED_SORT_FIELDS in the unified assets repository).
const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "name", label: "Наименование" },
  { value: "inv_number", label: "Инв. №" },
  { value: "series", label: "Серия" },
  { value: "asset_type", label: "Тип" },
  { value: "section", label: "Участок" },
  { value: "status", label: "Статус" },
  { value: "source", label: "Источник" },
  { value: "mileage", label: "Пробег НейроТОиР" },
  { value: "wialon_cnm", label: "Пробег Wialon" },
  { value: "wialon_cneh", label: "Моточасы" },
  { value: "speed", label: "Скорость" },
  { value: "last_message_at", label: "Последнее сообщение" },
]

const TABLE_COLUMNS: { label: string; sort: string }[] = [
  { label: "Источник", sort: "source" },
  { label: "Тип", sort: "asset_type" },
  { label: "Наименование / Номер", sort: "name" },
  { label: "Участок", sort: "section" },
  { label: "Пробег НейроТОиР, км", sort: "mileage" },
  { label: "Пробег Wialon, км", sort: "wialon_cnm" },
  { label: "Моточасы", sort: "wialon_cneh" },
  { label: "Скорость", sort: "speed" },
  { label: "Связь", sort: "last_message_at" },
  { label: "GPS · Карта", sort: "" },
  { label: "Состав", sort: "" },
  { label: "Весовая", sort: "" },
  { label: "Посл. ремонт", sort: "" },
  { label: "Статус / действие", sort: "status" },
]

export default function OsPage() {
  const { sections, sectionsData, getSectionId, hasAmbiguousSectionName } = useSections()
  const { profile } = useAuth()
  const canWrite = profile?.role === "admin" || profile?.role === "operator"
  const [assetTypes, setAssetTypes] = useState<AssetCatalogItem[]>([])
  const [assetStatuses, setAssetStatuses] = useState<AssetCatalogItem[]>([])
  const [sectionTree, setSectionTree] = useState<SectionTreeNode[]>([])
  const [sectionTreeError, setSectionTreeError] = useState("")
  const [assets,    setAssets]    = useState<FixedAsset[]>([])
  const [total,     setTotal]     = useState(0)
  const [overallTotal, setOverallTotal] = useState<number | null>(null)
  const [page,      setPage]      = useState(0)
  const [loading,   setLoading]   = useState(true)
  const [selected,  setSelected]  = useState<FixedAsset | null>(null)
  const [selectedUnit, setSelectedUnit] = useState<WialonUnit | null>(null)
  const [showAdd,   setShowAdd]   = useState(false)
  const [search,    setSearch]    = useState("")
  const debouncedSearch = useDebouncedValue(search.trim())
  // Deep link from other pages, e.g. /dashboard/directories/assets?q=<inventory number>
  useEffect(() => {
    const initialQuery = new URLSearchParams(window.location.search).get("q")
    if (initialQuery) setSearch(initialQuery)
  }, [])
  const [fType,     setFType]     = useState<AssetType | "">("")
  const [fSource,   setFSource]   = useState<UnifiedAsset["source"] | "">("")
  const [fSection,  setFSection]  = useState("")
  const [fStatus,   setFStatus]   = useState<AssetStatus | "">("")
  const [fBehavior, setFBehavior] = useState("")
  const [fConnection, setFConnection] = useState<ConnectionFilter>("")
  const [fMileageMin, setFMileageMin] = useState("")
  const [fMileageMax, setFMileageMax] = useState("")
  const [fWialonMin, setFWialonMin] = useState("")
  const [fWialonMax, setFWialonMax] = useState("")
  const [fSuspect, setFSuspect] = useState(false)
  const [sortBy, setSortBy] = useState("name")
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc")
  const [pageSize, setPageSize] = useState(50)
  const [showAdvanced, setShowAdvanced] = useState(false)
  // Typing a number must not fire a request per keystroke.
  const rangeKey = useDebouncedValue(JSON.stringify([fMileageMin, fMileageMax, fWialonMin, fWialonMax]))
  const extras = useMemo(() => {
    const [mileageMin, mileageMax, wialonMin, wialonMax] = JSON.parse(rangeKey) as string[]
    return { connection: fConnection, mileageMin, mileageMax, wialonMin, wialonMax, suspect: fSuspect, sortBy, sortOrder, pageSize }
  }, [rangeKey, fConnection, fSuspect, sortBy, sortOrder, pageSize])
  const extrasRef = useRef(extras)
  useEffect(() => { extrasRef.current = extras }, [extras])
  const [counts, setCounts] = useState<FixedAssetStats | null>(null)
  const [loadError, setLoadError] = useState("")
  const [statsError, setStatsError] = useState("")
  const [fWithoutOrgUnit, setFWithoutOrgUnit] = useState(false)
  const [selectedAssetIds, setSelectedAssetIds] = useState<string[]>([])
  const [showBulkOrgUnit, setShowBulkOrgUnit] = useState(false)
  const [bulkOrgUnitId, setBulkOrgUnitId] = useState("")
  const [bulkOrgUnitSaving, setBulkOrgUnitSaving] = useState(false)
  const [showInventoryImport, setShowInventoryImport] = useState(false)
  const [inventoryPreview, setInventoryPreview] = useState<FixedAssetInventoryImportPreviewItem[]>([])
  const [inventoryImportBusy, setInventoryImportBusy] = useState(false)
  const [inventoryImportError, setInventoryImportError] = useState("")
  const [showPassportImport, setShowPassportImport] = useState(false)
  const [passportImportText, setPassportImportText] = useState("")
  const [passportImportPreview, setPassportImportPreview] = useState<FixedAssetsPassportImportPreview | null>(null)
  const [passportImportBusy, setPassportImportBusy] = useState(false)
  const [passportImportError, setPassportImportError] = useState("")
  
  // Keep the latest filters available to the realtime listener.
  const filtersRef = useRef({ page: 0, search: "", fType: "" as AssetType | "", fSource: "" as UnifiedAsset["source"] | "", fSection: "", fStatus: "" as AssetStatus | "", fBehavior: "", fWithoutOrgUnit: false })
  const realtimeRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const realtimeBurstStartedAtRef = useRef<number | null>(null)

  // Load counters and depot names once.
  const fetchCounts = useCallback(async () => {
    try {
      const [stats, unified] = await Promise.all([
        api.fixedAssets.stats(),
        api.fixedAssets.unified({ limit: 1, offset: 0 }),
      ])
      setCounts(stats);
      setOverallTotal(unified.total)
      setStatsError("");
    } catch (error) {
      console.error("Failed to fetch asset counts:", error);
      setStatsError("Не удалось загрузить статистику основных средств.");
    }
  }, [])

  useEffect(() => {
    void Promise.all([
      api.fixedAssetCatalogs.list("types", { limit: 500, offset: 0 }),
      api.fixedAssetCatalogs.list("statuses", { limit: 500, offset: 0 }),
    ]).then(([types, statuses]) => {
      setAssetTypes(types.items)
      setAssetStatuses(statuses.items)
    }).catch((error) => console.error("Failed to load asset catalogs:", error))
  }, [])

  useEffect(() => {
    let active = true
    api.sections.tree()
      .then((tree) => {
        if (active) {
          setSectionTree(tree)
          setSectionTreeError("")
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setSectionTreeError(error instanceof Error ? error.message : "Не удалось загрузить дерево участков.")
        }
      })
    return () => { active = false }
  }, [])

  const fetchAssets = useCallback(async (
    pg: number,
    q: string,
    ft: string,
    source: UnifiedAsset["source"] | "",
    fs: string,
    section = fSection,
    behavior = fBehavior,
    withoutOrgUnit = fWithoutOrgUnit,
    silent = false,
  ) => {
    // Background (realtime) refreshes must not flash the loading state or empty the table.
    if (!silent) setLoading(true)
    try {
      // Sorting, page size and the extra filters are read from a ref so realtime refreshes
      // always use the user's current choices.
      const extra = extrasRef.current
      const params: Parameters<typeof api.fixedAssets.unified>[0] = {
        limit: extra.pageSize,
        offset: pg * extra.pageSize,
        sort_by: extra.sortBy,
        sort_order: extra.sortOrder,
      };
      if (extra.connection) params.connection = extra.connection
      if (extra.mileageMin !== "") params.mileage_min = extra.mileageMin
      if (extra.mileageMax !== "") params.mileage_max = extra.mileageMax
      if (extra.wialonMin !== "") params.wialon_min = extra.wialonMin
      if (extra.wialonMax !== "") params.wialon_max = extra.wialonMax
      if (extra.suspect) params.suspect = true
      if (q) params.q = q;
      if (ft) params.asset_type = ft as AssetType;
      if (source) params.source = source;
      if (fs || behavior) params.status = (fs || behavior) as AssetStatus;
      if (section) params.section_id = section;
      if (withoutOrgUnit) params.without_org_unit = true;

      const response = await api.fixedAssets.unified(params)
      const next = response.items.map(fromUnified)
      // Keep the same array when nothing changed so the table does not re-render.
      setAssets((current) => JSON.stringify(current) === JSON.stringify(next) ? current : next)
      setTotal(response.total);
      setLoadError("");

    } catch (e) {
      console.error("Ошибка загрузки ОС:", e)
      if (!silent) {
        setAssets([])
        setTotal(0)
        setLoadError("Не удалось загрузить основные средства. Попробуйте обновить страницу.");
      }
    } finally {
      if (!silent) setLoading(false)
    }
  }, [fSection, fBehavior, fWithoutOrgUnit])

  const realtimeFetchersRef = useRef({ fetchAssets, fetchCounts })

  useEffect(() => {
    realtimeFetchersRef.current = { fetchAssets, fetchCounts }
  }, [fetchAssets, fetchCounts])

  useEffect(() => { fetchCounts() }, [fetchCounts])

  // Keep the latest filters available to the realtime listener.
  useEffect(() => {
    filtersRef.current = { page, search: debouncedSearch, fType, fSource, fSection, fStatus, fBehavior, fWithoutOrgUnit }
  }, [page, debouncedSearch, fType, fSource, fSection, fStatus, fBehavior, fWithoutOrgUnit])

  // A Wialon sync updates every linked asset within ~3 s (one NOTIFY per row), every 2 min.
  // Wait for the burst to finish (trailing debounce, capped at 10 s) and refresh once, silently.
  useRealtime(useCallback((event) => {
    if (event.resource !== "fixed_assets") return
    const now = Date.now()
    if (realtimeBurstStartedAtRef.current === null) realtimeBurstStartedAtRef.current = now
    const waited = now - realtimeBurstStartedAtRef.current
    if (realtimeRefreshTimerRef.current) clearTimeout(realtimeRefreshTimerRef.current)
    realtimeRefreshTimerRef.current = setTimeout(() => {
      realtimeRefreshTimerRef.current = null
      realtimeBurstStartedAtRef.current = null
      const filters = filtersRef.current
      const { fetchAssets: refreshAssets, fetchCounts: refreshCounts } = realtimeFetchersRef.current
      void refreshAssets(filters.page, filters.search, filters.fType, filters.fSource, filters.fStatus, filters.fSection, filters.fBehavior, filters.fWithoutOrgUnit, true)
      void refreshCounts()
    }, Math.max(0, Math.min(2500, 10000 - waited)))
  }, []), ["fixed_assets"])

  useEffect(() => () => {
    if (realtimeRefreshTimerRef.current) clearTimeout(realtimeRefreshTimerRef.current)
  }, [])

  // Reset the page when filters change.
  useEffect(() => {
    setPage(0)
    setSelectedAssetIds([])
  }, [search, fType, fSource, fSection, fStatus, fBehavior, fWithoutOrgUnit, extras])

  useEffect(() => {
    setSelectedAssetIds([])
  }, [page])

  useEffect(() => {
    fetchAssets(page, debouncedSearch, fType, fSource, fStatus, fSection, fBehavior)
  }, [fetchAssets, page, debouncedSearch, fType, fSource, fSection, fStatus, fBehavior, extras]);

  const totalPages    = Math.ceil(total / pageSize)
  // Sorting and page size are view settings, not filters, so they are not counted here.
  const advancedActive = [fConnection, fMileageMin, fMileageMax, fWialonMin, fWialonMax, fSuspect].filter(Boolean).length
  const activeFilters = [fType, fSource, fSection, fStatus, fBehavior, search, fWithoutOrgUnit].filter(Boolean).length + advancedActive
  const clearFilters  = () => {
    setFType(""); setFSource(""); setFSection(""); setFStatus(""); setFBehavior(""); setFWithoutOrgUnit(false); setSearch("")
    setFConnection(""); setFMileageMin(""); setFMileageMax(""); setFWialonMin(""); setFWialonMax(""); setFSuspect(false)
  }
  // Clicking a header sorts by it; clicking the active one flips the direction.
  const toggleSort = (field: string) => {
    if (sortBy === field) setSortOrder((current) => current === "asc" ? "desc" : "asc")
    else { setSortBy(field); setSortOrder("asc") }
  }
  const selectType = (code: string) => setFType((current) => current === code ? "" : code)
  const selectBehavior = (code: string) => { setFStatus(""); setFBehavior((current) => current === code ? "" : code) }
  const selectStatus = (code: string, behavior?: string) => {
    setFType("")
    if (behavior) {
      selectBehavior(behavior)
      return
    }
    setFBehavior("")
    setFStatus((current) => current === code ? "" : code)
  }
  const waitingPartsCode = assetStatuses.find((item) =>
    item.names.ru.toLocaleLowerCase("ru-RU").includes("запас"),
  )?.code ?? "waiting_spare_parts"
  const statusFilters = [
    { code: "operational", label: "В эксплуатации", behavior: "operational", icon: CheckCircle, tone: "emerald" },
    { code: "maintenance", label: "На ТО", behavior: "maintenance", icon: Wrench, tone: "amber" },
    { code: "repair", label: "В ремонте", behavior: "repair", icon: AlertTriangle, tone: "orange" },
    { code: waitingPartsCode, label: "Ожидание запасных частей", icon: Package, tone: "violet" },
    { code: "out_of_service", label: "Выведены из ОС", behavior: "out_of_service", icon: XCircle, tone: "rose" },
  ]
  const selectedStatus = fBehavior || fStatus
  const filtered      = assets  // Filtering is performed by the server.
  // Key facts of the other modules for the rows on screen (GPS verdict, GTK train, scales, last repair); a failure just leaves the cells empty.
  const [overview, setOverview] = useState<Record<string, AssetOverview>>({})
  const [view360, setView360] = useState<{ asset: FixedAsset; tab: Asset360Tab } | null>(null)
  const overviewKey = filtered.filter((row) => !row.id.startsWith("wialon:") && !row.id.startsWith("gtk:")).map((row) => row.id).join(",")
  useEffect(() => {
    if (!overviewKey) { setOverview({}); return }
    let live = true
    api.fixedAssets.overview(overviewKey.split(",")).then((items) => { if (live) setOverview(items) }).catch(() => { if (live) setOverview({}) })
    return () => { live = false }
  }, [overviewKey])
  const selectableAssetIds = filtered
    .filter((asset) => !isExternalOnly(asset.source) && !asset.id.startsWith("wialon:") && !asset.id.startsWith("gtk:"))
    .map((asset) => asset.id)
  const allPageSelected = selectableAssetIds.length > 0
    && selectableAssetIds.every((assetId) => selectedAssetIds.includes(assetId))

  const applyBulkOrgUnit = async () => {
    if (!bulkOrgUnitId || selectedAssetIds.length === 0) return
    setBulkOrgUnitSaving(true)
    try {
      await api.fixedAssets.bulkUpdateOrgUnit({
        asset_ids: selectedAssetIds,
        org_unit_id: bulkOrgUnitId,
      })
      setShowBulkOrgUnit(false)
      setSelectedAssetIds([])
      setPage(0)
      await fetchAssets(0, debouncedSearch, fType, fSource, fStatus, fSection, fBehavior, fWithoutOrgUnit)
      await fetchCounts()
    } catch (error) {
      alert("Не удалось назначить участок: " + (error instanceof Error ? error.message : "ошибка API"))
    } finally {
      setBulkOrgUnitSaving(false)
    }
  }

  const previewInventoryFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setInventoryImportBusy(true)
    setInventoryImportError("")
    setInventoryPreview([])
    try {
      const text = await file.text()
      const preview = await api.fixedAssets.previewInventoryImport({ csv_text: text })
      setInventoryPreview(preview.items)
    } catch (error) {
      setInventoryImportError(error instanceof Error ? error.message : "Не удалось проверить файл.")
    } finally {
      setInventoryImportBusy(false)
      event.target.value = ""
    }
  }

  const applyInventoryPreview = async () => {
    const rows: FixedAssetInventoryImportApplyRow[] = inventoryPreview
      .filter((row) => row.status === "ok" && row.asset_id && row.inv_number)
      .map((row) => ({
        asset_id: row.asset_id!,
        inv_number: row.inv_number!,
        accounting_inv_number: row.accounting_inv_number,
      }))
    if (rows.length === 0) return
    setInventoryImportBusy(true)
    setInventoryImportError("")
    try {
      const result = await api.fixedAssets.applyInventoryImport(rows)
      setShowInventoryImport(false)
      setInventoryPreview([])
      setSelectedAssetIds([])
      await fetchAssets(page, debouncedSearch, fType, fSource, fStatus, fSection, fBehavior, fWithoutOrgUnit)
      await fetchCounts()
      alert(`Импорт завершён. Обновлено объектов: ${result.updated}.`)
    } catch (error) {
      setInventoryImportError(error instanceof Error ? error.message : "Не удалось применить импорт.")
    } finally {
      setInventoryImportBusy(false)
    }
  }

  const previewPassportImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    setPassportImportBusy(true)
    setPassportImportError("")
    setPassportImportPreview(null)
    try {
      if (file.size > 10_000_000) {
        throw new Error("Размер JSON-файла не должен превышать 10 МБ.")
      }
      const jsonText = await file.text()
      const preview = await api.fixedAssets.previewPassportJsonImport({ json_text: jsonText })
      setPassportImportText(jsonText)
      setPassportImportPreview(preview)
    } catch (error) {
      setPassportImportText("")
      setPassportImportError(error instanceof Error ? error.message : "Не удалось проверить JSON-файл.")
    } finally {
      setPassportImportBusy(false)
      event.target.value = ""
    }
  }

  const applyPassportImport = async () => {
    if (!passportImportPreview || passportImportPreview.ready !== passportImportPreview.total) return
    const confirmed = window.confirm(
      `Будут удалены ${passportImportPreview.current_assets} текущих основных средств, их связи с источниками и журнал изменений. Если найдутся связанные наряды, планы ТО или другие записи, замена остановится. Копия не создаётся. Будет загружено ${passportImportPreview.ready} новых записей. Продолжить?`,
    )
    if (!confirmed) return
    setPassportImportBusy(true)
    setPassportImportError("")
    try {
      const result = await api.fixedAssets.applyPassportJsonImport({
        json_text: passportImportText,
        source_hash: passportImportPreview.source_hash,
      })
      setSelectedAssetIds([])
      await fetchAssets(0, debouncedSearch, fType, fSource, fStatus, fSection, fBehavior, fWithoutOrgUnit)
      await fetchCounts()
      setPage(0)
      setShowPassportImport(false)
      setPassportImportPreview(null)
      setPassportImportText("")
      alert(`Реестр заменён. Удалено: ${result.deleted_count}; загружено: ${result.imported_count}.`)
    } catch (error) {
      setPassportImportError(russianApiError(error, "Не удалось применить импорт. Изменения не сохранены."))
    } finally {
      setPassportImportBusy(false)
    }
  }

  const handleSave = async (updated: FixedAsset) => {
    if (hasAmbiguousSectionName(updated.depot)) {
      alert("Невозможно выбрать участок: название не уникально. Выберите участок по ID.")
      return
    }
    try {
      await api.fixedAssets.update(updated.id, {
        ...toRow(updated),
        section_id: getSectionId(updated.depot) ?? updated.sectionId,
      });
      fetchAssets(page, search, fType, fSource, fStatus, fSection, fBehavior)
      fetchCounts()
      setSelected(null)
    } catch (error) {
      alert(russianApiError(error, "Не удалось сохранить основное средство."));
    }
  }

  const handleDelete = async (a: FixedAsset) => {
    try {
      await api.fixedAssets.remove(a.id);
      fetchAssets(page, search, fType, fSource, fStatus, fSection, fBehavior)
      fetchCounts()
      setSelected(null)
    } catch (error) {
      alert(russianApiError(error, "Не удалось удалить основное средство."));
    }
  }

  const handleAdd = async (a: FixedAsset, wialonUnit?: WialonUnit) => {
    if (wialonUnit) {
      if (a.assetType !== "locomotive" && a.assetType !== "diesel" && a.assetType !== "wagon") {
        alert("Выберите допустимый тип основного средства.")
        return
      }
      if (hasAmbiguousSectionName(a.depot)) {
        alert("Невозможно выбрать участок: название не уникально. Выберите участок по ID.")
        return
      }
      try {
        const sectionId = getSectionId(a.depot) ?? null
        const result = await api.wialon.createAsset(wialonUnit.unit_id, {
          inv_number: a.invNumber,
          name: a.name,
          asset_type: a.assetType,
          series: a.series || null,
          section_id: sectionId,
        })
        if (result.warning) alert(result.warning)
        setSelectedUnit(null)
        setShowAdd(false)
        await fetchAssets(0, search, fType, fSource, fStatus, fSection, fBehavior)
        await fetchCounts()
        setPage(0)
      } catch (error) {
        alert(russianApiError(error, "Не удалось создать основное средство из Wialon."))
      }
      return
    }
    if (hasAmbiguousSectionName(a.depot)) {
      alert("Невозможно выбрать участок: название не уникально. Выберите участок по ID.")
      return
    }
    try {
      await api.fixedAssets.create({
        ...toRow(a),
        section_id: getSectionId(a.depot) ?? null,
      });
      fetchAssets(0, search, fType, fSource, fStatus, fSection, fBehavior)
      fetchCounts()
      setPage(0)
      setShowAdd(false)
    } catch (error) {
      alert(russianApiError(error, "Не удалось добавить основное средство."))
    }
  }

  const selCls = "appearance-none border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 pr-8 text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"

  if (loading) return (
    <div className="flex items-center justify-center h-96 text-gray-400 text-sm gap-3">
      <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"/>
      Загрузка данных ОС...
    </div>
  )

  return (
    <div className="p-8 space-y-6">
      {view360 && (
        <Asset360Dialog
          subject={{ id: view360.asset.id, name: view360.asset.name, invNumber: view360.asset.invNumber, assetType: view360.asset.assetType, sectionName: sectionsData.find((section) => section.id === view360.asset.orgUnitId)?.name || view360.asset.depot, mileage: view360.asset.mileage, wialonMileage: view360.asset.wialonMileage, engineHours: view360.asset.engineHours, speed: view360.asset.speed, lastMessageAt: view360.asset.lastMessageAt, wialonOnline: view360.asset.wialonOnline ?? null, unitId: view360.asset.unitId ?? null, statusLabel: view360.asset.statusLabel || statusConfig[view360.asset.status]?.label || view360.asset.status }}
          overview={overview[view360.asset.id]}
          initialTab={view360.tab}
          onClose={() => setView360(null)}
          onEdit={() => { const target = view360.asset; setView360(null); setSelected(target) }}
        />
      )}
      {selected && <AssetModal asset={selected} onClose={() => setSelected(null)} onSave={handleSave} onDelete={canWrite ? handleDelete : undefined} sections={sections} sectionsData={sectionsData} types={assetTypes} statuses={assetStatuses} canWrite={canWrite} canApproveOpening={profile?.role === "admin"} currentUserId={profile?.id} onUpdated={(updatedAsset) => {
        if (updatedAsset) setSelected((current) => current ? {
          ...current,
          assetType: updatedAsset.asset_type,
          series: updatedAsset.series ?? "",
          invNumber: updatedAsset.inv_number,
          wialonId: updatedAsset.wialon_id,
          orgUnitId: updatedAsset.org_unit_id,
          depot: updatedAsset.depot ?? current.depot,
          name: updatedAsset.name,
          number: updatedAsset.number ?? "",
          modelId: updatedAsset.model_id,
          serialNumber: updatedAsset.serial_number ?? "",
          accountingInvNumber: updatedAsset.accounting_inv_number ?? "",
          commissionedAt: updatedAsset.commissioned_at,
          decommissionedAt: updatedAsset.decommissioned_at,
          yearBuilt: updatedAsset.year_built?.toString() ?? "",
        } : current)
        void fetchAssets(page, debouncedSearch, fType, fSource, fStatus, fSection, fBehavior)
        void fetchCounts()
      }}/>}
      {showAdd && canWrite && <AddAssetModal onClose={() => { setShowAdd(false); setSelectedUnit(null) }} onSave={handleAdd} sections={sections} types={assetTypes} statuses={assetStatuses} wialonUnit={selectedUnit ?? undefined}/>}
      {showBulkOrgUnit && canWrite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="bulk-org-unit-title">
          <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl dark:bg-gray-900">
            <h2 id="bulk-org-unit-title" className="text-lg font-semibold text-gray-900 dark:text-white">Назначить участок</h2>
            <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">
              Будет обновлено объектов: <strong>{selectedAssetIds.length}</strong>. Участок: <strong>{sectionsData.find((section) => section.id === bulkOrgUnitId)?.name || "не выбран"}</strong>.
            </p>
            <select value={bulkOrgUnitId} onChange={(event) => setBulkOrgUnitId(event.target.value)} className={`${selCls} mt-4 w-full`}>
              <option value="">Выберите участок</option>
              {sectionsData.map((section) => <option key={section.id} value={section.id}>{section.name}</option>)}
            </select>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowBulkOrgUnit(false)} disabled={bulkOrgUnitSaving}>Отмена</Button>
              <Button onClick={() => void applyBulkOrgUnit()} disabled={!bulkOrgUnitId || bulkOrgUnitSaving}>
                {bulkOrgUnitSaving ? "Сохранение..." : "Подтвердить"}
              </Button>
            </div>
          </div>
        </div>
      )}
      {showInventoryImport && canWrite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="inventory-import-title">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-xl bg-white p-5 shadow-xl dark:bg-gray-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="inventory-import-title" className="text-lg font-semibold text-gray-900 dark:text-white">Импорт инв. номеров</h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">CSV: столбцы asset_id или name, inv_number, accounting_inv_number (необязательно).</p>
              </div>
              <Button variant="outline" onClick={() => setShowInventoryImport(false)} disabled={inventoryImportBusy}>Закрыть</Button>
            </div>
            <label className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Выберите CSV-файл
              <input className="mt-2 block w-full text-sm" type="file" accept=".csv,text/csv" onChange={(event) => void previewInventoryFile(event)} disabled={inventoryImportBusy}/>
            </label>
            {inventoryImportBusy && <p className="mt-3 text-sm text-gray-500">Проверка данных...</p>}
            {inventoryImportError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{inventoryImportError}</p>}
            {inventoryPreview.length > 0 && (
              <>
                <div className="mt-4 overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                      <tr>{["Строка","Результат","Основное средство","Инв. номер","Бухгалтерский номер","Комментарий"].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {inventoryPreview.map((row) => <tr key={row.row_number}>
                        <td className="px-3 py-2">{row.row_number}</td>
                        <td className="px-3 py-2">{row.status === "ok" ? "Готово" : row.status === "not_found" ? "Не найдено" : row.status === "ambiguous" ? "Неоднозначно" : row.status === "duplicate" ? "Дубликат" : "Пусто"}</td>
                        <td className="px-3 py-2">{row.asset_name || row.asset_id || "—"}</td>
                        <td className="px-3 py-2">{row.inv_number ? `Инв. № ${row.inv_number}` : "—"}</td>
                        <td className="px-3 py-2">{row.accounting_inv_number || "—"}</td>
                        <td className="px-3 py-2">{row.message}</td>
                      </tr>)}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setInventoryPreview([])} disabled={inventoryImportBusy}>Сбросить</Button>
                  <Button onClick={() => void applyInventoryPreview()} disabled={inventoryImportBusy || !inventoryPreview.some((row) => row.status === "ok")}>
                    Подтвердить импорт ({inventoryPreview.filter((row) => row.status === "ok").length})
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {showPassportImport && canWrite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-labelledby="passport-import-title">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-auto rounded-xl bg-white p-5 shadow-xl dark:bg-gray-900">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="passport-import-title" className="text-lg font-semibold text-gray-900 dark:text-white">Замена реестра основных средств из JSON</h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Сначала будет выполнена проверка без записи. Связанные наряды, планы ТО и другие записи не удаляются: при их наличии замена будет остановлена. Копия реестра не сохраняется.
                </p>
              </div>
              <Button variant="outline" onClick={() => setShowPassportImport(false)} disabled={passportImportBusy}>Закрыть</Button>
            </div>
            <label className="mt-4 block text-sm font-medium text-gray-700 dark:text-gray-300">
              Выберите JSON-файл
              <input className="mt-2 block w-full text-sm" type="file" accept=".json,application/json" onChange={(event) => void previewPassportImportFile(event)} disabled={passportImportBusy}/>
            </label>
            {passportImportBusy && <p className="mt-3 text-sm text-gray-500">Проверка данных...</p>}
            {passportImportError && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/30 dark:text-red-300">{passportImportError}</p>}
            {passportImportPreview && (
              <>
                <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  <p className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800">В файле: <strong>{passportImportPreview.total}</strong></p>
                  <p className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800">Готово: <strong>{passportImportPreview.ready}</strong></p>
                  <p className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800">Ошибки: <strong>{passportImportPreview.blocked}</strong></p>
                  <p className="rounded-lg bg-gray-50 p-3 dark:bg-gray-800">Текущий реестр: <strong>{passportImportPreview.current_assets}</strong></p>
                </div>
                <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
                  Повторяющихся групп инвентарных номеров: {passportImportPreview.duplicate_inventory_groups}.
                  {" "}Повторяющихся групп серийных номеров: {passportImportPreview.duplicate_number_groups}.
                </p>
                <div className="mt-4 max-h-80 overflow-auto rounded-lg border border-gray-200 dark:border-gray-700">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-gray-50 text-xs uppercase text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                      <tr>{["Строка","Результат","Тип","Модель","Серийный номер","Инв. номер","Участок","Wialon ID","GTK ID","Комментарий"].map((heading) => <th key={heading} className="px-3 py-2">{heading}</th>)}</tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                      {passportImportPreview.items.map((row) => <tr key={row.row_number}>
                        <td className="px-3 py-2">{row.row_number}</td>
                        <td className="px-3 py-2">{row.status === "ready" ? "Готово" : row.status === "duplicate" ? "Дубликат (допущен)" : "Ошибка"}</td>
                        <td className="px-3 py-2">{row.asset_type || "—"}</td>
                        <td className="px-3 py-2">{row.model || "—"}</td>
                        <td className="px-3 py-2">{row.serial_number || "—"}</td>
                        <td className="px-3 py-2">{row.inv_number ? `Инв. № ${row.inv_number}` : "—"}</td>
                        <td className="px-3 py-2">{row.section || "—"}</td>
                        <td className="px-3 py-2">{row.wialon_id || "—"}</td>
                        <td className="px-3 py-2">{row.gtk_id || "—"}</td>
                        <td className="px-3 py-2">{row.issue || "—"}</td>
                      </tr>)}
                    </tbody>
                  </table>
                </div>
                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <Button onClick={() => void applyPassportImport()} disabled={passportImportBusy || passportImportPreview.ready !== passportImportPreview.total}>
                    {`Заменить реестр (${passportImportPreview.ready})`}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Справочник основных средств</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Реестр подвижного состава — локомотивы и вагоны</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {profile?.role !== "master" && <Link href="/dashboard/os/wialon" className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950/40">Данные Wialon</Link>}
          {canWrite && <Button variant="outline" onClick={() => {
            setShowPassportImport(true)
            setPassportImportError("")
            setPassportImportPreview(null)
            setPassportImportText("")
          }}>Импорт ОС из JSON</Button>}
          {canWrite && <Button variant="outline" onClick={() => { setShowInventoryImport(true); setInventoryImportError(""); setInventoryPreview([]) }}>Импорт инв. номеров</Button>}
          {canWrite && <Button className="gap-2 bg-green-600 hover:bg-green-700" onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4"/> Добавить ОС
          </Button>}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-slate-50 to-blue-50/70 shadow-sm dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-blue-950/30">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/20">
              <Train className="h-6 w-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Всего объектов</p>
              <p className="text-3xl font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
                {overallTotal ?? "—"}
              </p>
            </div>
          </div>
          <button type="button" onClick={clearFilters}
            className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-white/80 px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 hover:bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-blue-900 dark:bg-slate-900/80 dark:text-blue-300 dark:hover:bg-slate-800">
            <X className="h-4 w-4" />
            Все объекты
          </button>
        </div>

        <div className="space-y-6 p-5 sm:p-6">
          <section aria-labelledby="asset-type-filters">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id="asset-type-filters" className="text-sm font-bold tracking-wide text-slate-700 dark:text-slate-200">Тип ТС</h2>
              <span className="text-xs text-slate-400">Выберите один тип</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {ASSET_TYPE_FILTERS.map(({ code, label, icon: Icon, tone }) => (
                <button type="button" key={code} aria-pressed={fType === code}
                  onClick={() => { setFStatus(""); setFBehavior(""); selectType(code) }}
                  className={`group inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-2 text-left text-sm shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                    fType === code
                      ? "border-indigo-500 bg-indigo-600 text-white shadow-indigo-300/40 dark:shadow-indigo-950/50"
                      : "border-slate-200 bg-white/90 text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
                  }`}>
                  <span className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                    fType === code ? "bg-white/15 text-white" : FILTER_TONE_CLASSES[tone].soft
                  }`}>
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="font-semibold">{label}</span>
                  <span className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums ${
                    fType === code ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}>
                    {counts?.by_asset_type[code] ?? 0}
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section aria-labelledby="asset-status-filters">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id="asset-status-filters" className="text-sm font-bold tracking-wide text-slate-700 dark:text-slate-200">Статус</h2>
              <span className="text-xs text-slate-400">Фильтр по состоянию</span>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {statusFilters.map(({ code, label, behavior, icon: Icon, tone }) => {
                const count = behavior
                  ? counts?.by_status_behavior[behavior] ?? 0
                  : counts?.by_status[code] ?? 0
                const active = selectedStatus === (behavior || code)
                return (
                  <button type="button" key={label} aria-pressed={active}
                    onClick={() => selectStatus(code, behavior)}
                    className={`group inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-2 text-left text-sm shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                      active
                        ? "border-emerald-500 bg-emerald-600 text-white shadow-emerald-300/40 dark:shadow-emerald-950/50"
                        : "border-slate-200 bg-white/90 text-slate-700 hover:border-emerald-300 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-200"
                    }`}>
                    <Icon className={`h-4 w-4 ${active ? "text-white" : FILTER_TONE_CLASSES[tone].icon}`} />
                    <span className="font-semibold">{label}</span>
                    <span className={`min-w-7 rounded-full px-2 py-0.5 text-center text-xs font-bold tabular-nums ${
                      active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}>
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <section aria-labelledby="section-tree-filter">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="section-tree-filter" className="text-sm font-bold tracking-wide text-slate-700 dark:text-slate-200">Участки</h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Структура из дерева участков</p>
              </div>
              <button type="button" aria-pressed={!fSection} onClick={() => setFSection("")}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  !fSection
                    ? "border-blue-500 bg-blue-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-blue-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                }`}>
                <Building2 className="h-3.5 w-3.5" />
                Все участки
                <span className={`rounded-full px-1.5 py-0.5 tabular-nums ${!fSection ? "bg-white/20" : "bg-slate-100 dark:bg-slate-800"}`}>
                  {overallTotal ?? "—"}
                </span>
              </button>
            </div>
            {sectionTreeError ? (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600 dark:border-red-900 dark:bg-red-950/30 dark:text-red-400">{sectionTreeError}</p>
            ) : sectionTree.length ? (
              <div className="max-h-72 overflow-auto rounded-2xl border border-slate-200/80 bg-white/50 p-3 dark:border-slate-800 dark:bg-slate-950/30">
                <SectionFilterBranches
                  nodes={sectionTree}
                  activeId={fSection}
                  counts={counts?.by_section ?? {}}
                  onSelect={(id) => setFSection((current) => current === id ? "" : id)}
                />
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                Дерево участков пока пусто.
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4">
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400"/>
            <Input placeholder="Поиск по инвентарному номеру, наименованию, серии..." className="pl-9"
              value={search} onChange={e => setSearch(e.target.value)}/>
          </div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <SlidersHorizontal className="w-4 h-4"/><span>Фильтры:</span>
          </div>

          {/* Source */}
          <div className="relative">
            <select aria-label="Источник" value={fSource} onChange={(event) => setFSource(event.target.value as UnifiedAsset["source"] | "")} className={selCls}>
              <option value="">Все источники</option>
              <option value="toir">НейроТОиР</option>
              <option value="wialon">Wialon</option>
              <option value="gtk">ГТК</option>
              <option value="both">НейроТОиР + Wialon</option>
              <option value="toir_gtk">НейроТОиР + ГТК</option>
              <option value="toir_wialon_gtk">НейроТОиР + Wialon + ГТК</option>
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none"/>
          </div>

          <label className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 dark:border-gray-600 dark:text-gray-300">
            <input type="checkbox" checked={fWithoutOrgUnit} onChange={(event) => setFWithoutOrgUnit(event.target.checked)} />
            Без участка
          </label>

          <button type="button" onClick={() => setShowAdvanced((current) => !current)} aria-expanded={showAdvanced}
            className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">
            <SlidersHorizontal className="w-3.5 h-3.5"/> Ещё фильтры{advancedActive > 0 && <span className="rounded-full bg-blue-600 px-1.5 text-[10px] font-semibold text-white">{advancedActive}</span>}
          </button>

          {/* Sorting */}
          <div className="flex items-center gap-1.5 text-sm text-gray-500">
            <span>Сортировка:</span>
            <div className="relative">
              <select aria-label="Сортировать по" value={sortBy} onChange={(event) => setSortBy(event.target.value)} className={selCls}>
                {SORT_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none"/>
            </div>
            <button type="button" onClick={() => setSortOrder((current) => current === "asc" ? "desc" : "asc")}
              aria-label={sortOrder === "asc" ? "По возрастанию" : "По убыванию"}
              title={sortOrder === "asc" ? "По возрастанию" : "По убыванию"}
              className="rounded-lg border border-gray-300 px-2.5 py-2 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-800">
              {sortOrder === "asc" ? "▲ А→Я" : "▼ Я→А"}
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-sm text-gray-500">
            <span>На странице:</span>
            <div className="relative">
              <select aria-label="Записей на странице" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))} className={selCls}>
                {PAGE_SIZE_OPTIONS.map((size) => <option key={size} value={size}>{size}</option>)}
              </select>
              <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none"/>
            </div>
          </div>

          {activeFilters > 0 && (
            <button onClick={clearFilters}
              className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700 font-medium px-2.5 py-1.5 rounded-lg hover:bg-red-50 transition-colors border border-red-200 dark:border-red-800">
              <X className="w-3.5 h-3.5"/> Сбросить ({activeFilters})
            </button>
          )}
          <div className="ml-auto text-xs text-gray-400">
            Найдено: <span className="font-semibold text-gray-700 dark:text-gray-300">{total}</span>
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-4 grid grid-cols-1 gap-4 border-t border-gray-100 pt-4 dark:border-gray-800 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">Связь Wialon</label>
              <div className="relative">
                <select aria-label="Связь Wialon" value={fConnection} onChange={(event) => setFConnection(event.target.value as ConnectionFilter)} className={selCls + " w-full"}>
                  <option value="">Любая</option>
                  <option value="online">Онлайн (сообщение до 15 мин)</option>
                  <option value="offline">Нет связи (более 15 мин)</option>
                  <option value="no_unit">Без блока Wialon</option>
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-400 pointer-events-none"/>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">Пробег НейроТОиР, км</label>
              <div className="flex items-center gap-2">
                <Input type="number" min="0" inputMode="decimal" placeholder="от" aria-label="Пробег НейроТОиР от" value={fMileageMin} onChange={(event) => setFMileageMin(event.target.value)} />
                <span className="text-gray-400">—</span>
                <Input type="number" min="0" inputMode="decimal" placeholder="до" aria-label="Пробег НейроТОиР до" value={fMileageMax} onChange={(event) => setFMileageMax(event.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-500">Пробег Wialon, км</label>
              <div className="flex items-center gap-2">
                <Input type="number" min="0" inputMode="decimal" placeholder="от" aria-label="Пробег Wialon от" value={fWialonMin} onChange={(event) => setFWialonMin(event.target.value)} />
                <span className="text-gray-400">—</span>
                <Input type="number" min="0" inputMode="decimal" placeholder="до" aria-label="Пробег Wialon до" value={fWialonMax} onChange={(event) => setFWialonMax(event.target.value)} />
              </div>
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-700 dark:border-gray-600 dark:text-gray-300">
                <input type="checkbox" checked={fSuspect} onChange={(event) => setFSuspect(event.target.checked)} />
                Только подозрительные ⚠
              </label>
            </div>
          </div>
        )}
      </div>

      {(loadError || statsError) && <div role="alert" className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">{loadError || statsError}</div>}
      {canWrite && selectedAssetIds.length > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 dark:border-blue-900 dark:bg-blue-950/30">
          <span className="text-sm text-blue-800 dark:text-blue-200">Выбрано основных средств: {selectedAssetIds.length}</span>
          <Button onClick={() => { setBulkOrgUnitId(""); setShowBulkOrgUnit(true) }}>Назначить участок</Button>
        </div>
      )}
      {/* Table */}
      <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50">
              {canWrite && <th className="px-3 py-3.5"><input type="checkbox" aria-label="Выбрать все основные средства на странице" checked={allPageSelected} disabled={selectableAssetIds.length === 0} onChange={() => setSelectedAssetIds((current) => allPageSelected ? current.filter((id) => !selectableAssetIds.includes(id)) : Array.from(new Set([...current, ...selectableAssetIds])))} /></th>}
              {TABLE_COLUMNS.map((column) => {
                const active = sortBy === column.sort
                return (
                  <th key={column.label} aria-sort={active ? (sortOrder === "asc" ? "ascending" : "descending") : "none"}
                    className="text-left px-4 py-3.5 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider whitespace-nowrap">
                    {!column.sort ? <span>{column.label}</span> : <button type="button" onClick={() => toggleSort(column.sort)} title="Нажмите для сортировки"
                      className={`inline-flex items-center gap-1 uppercase tracking-wider hover:text-gray-900 dark:hover:text-white ${active ? "text-blue-600 dark:text-blue-400" : ""}`}>
                      {column.label}
                      <span aria-hidden="true" className={active ? "" : "opacity-30"}>{active ? (sortOrder === "asc" ? "▲" : "▼") : "↕"}</span>
                    </button>}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
            {filtered.length === 0 && (
              <tr><td colSpan={canWrite ? 15 : 14} className="px-5 py-12 text-center text-sm text-gray-400">
                <Search className="w-8 h-8 mx-auto mb-2 opacity-30"/>
                Ничего не найдено
              </td></tr>
            )}
            {filtered.map((a) => {
              const st = statusConfig[a.status] || { label: a.statusLabel || a.status || "—", icon: CheckCircle, cls: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300", dot: "bg-blue-500" }
              const typeConfig: Record<string, { label: string; cls: string; Icon: React.ElementType }> = {
                locomotive: { label: "Локомотив", cls: "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300", Icon: Train },
                diesel: { label: "Тепловоз", cls: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300", Icon: Train },
                wagon: { label: "Вагон", cls: "bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300", Icon: Container },
              }
              const tc = typeConfig[a.assetType] || { label: assetTypes.find((item) => item.code === a.assetType)?.names.ru || a.assetTypeLabel || a.assetType || "—", cls: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300", Icon: Container }
              const stale = !a.lastMessageAt || Date.now() - new Date(a.lastMessageAt).getTime() > 24 * 60 * 60 * 1000
              const connection = stale ? "Давно" : a.wialonOnline ? "Онлайн" : "Нет связи"
              const sourceLabel = SOURCE_LABELS[a.source] ?? "НейроТОиР"
              const orgUnit = sectionsData.find((section) => section.id === a.orgUnitId)
              const rowUnit: WialonUnit | null = a.unitId ? {
                unit_id: a.unitId,
                name: a.name,
                cnm: a.wialonMileage || null,
                cneh: a.engineHours || null,
                speed: a.speed || null,
                last_message_at: a.lastMessageAt,
                is_online: a.wialonOnline ?? false,
                suspect_absolute: a.suspectAbsolute,
                linked_asset: null,
                counter_state: null,
                rejected_count: 0,
              } : null
              const externalOnly = isExternalOnly(a.source)
              const isSelectable = canWrite && !externalOnly && !a.id.startsWith("wialon:") && !a.id.startsWith("gtk:")
              return (
                <tr key={a.id} onClick={!externalOnly ? () => setView360({ asset: a, tab: "summary" }) : undefined}
                  className={`hover:bg-blue-50/40 dark:hover:bg-blue-950/20 transition-colors ${!externalOnly ? "cursor-pointer" : ""}`}>
                  {canWrite && <td className="px-3 py-3.5" onClick={(event) => event.stopPropagation()}>{isSelectable ? <input type="checkbox" aria-label={`Выбрать ${a.name}`} checked={selectedAssetIds.includes(a.id)} onChange={(event) => setSelectedAssetIds((current) => event.target.checked ? [...current, a.id] : current.filter((id) => id !== a.id))} /> : "—"}</td>}
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${SOURCE_BADGES[a.source] ?? SOURCE_BADGES.toir}`}>{sourceLabel}</span>
                  </td>
                  <td className="px-4 py-3.5"><span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-md ${tc.cls}`}><tc.Icon className="w-3 h-3"/>{tc.label}</span></td>
                  <td className="px-4 py-3.5">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">{a.name}{a.suspectAbsolute && <span className="ml-2 text-amber-600 dark:text-amber-400" title="Подозрительное значение Wialon">⚠</span>}</p>
                    {(a.invNumber || a.unitId) && <p className="text-xs text-gray-400 truncate max-w-[220px]">{a.invNumber ? `Инв. № ${a.invNumber}` : `ID ${a.unitId}`}</p>}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-gray-600 dark:text-gray-300">{orgUnit?.name || a.depot || "—"}</td>
                  <td className="px-4 py-3.5 text-sm text-gray-700 dark:text-gray-200">{formatKm(a.mileage)}</td>
                  <td className="px-4 py-3.5 text-sm text-gray-700 dark:text-gray-200">{a.unitId ? formatKm(a.wialonMileage) : "—"}</td>
                  <td className="px-4 py-3.5 text-sm text-gray-700 dark:text-gray-200">{a.unitId ? a.engineHours || "—" : "—"}</td>
                  <td className="px-4 py-3.5 text-sm text-gray-700 dark:text-gray-200">{a.unitId ? `${a.speed || "0"} км/ч` : "—"}</td>
                  <td className="px-4 py-3.5">
                    {a.unitId ? <span className={`inline-flex items-center gap-1 text-xs font-medium ${a.wialonOnline ? "text-emerald-600 dark:text-emerald-400" : stale ? "text-amber-600 dark:text-amber-400" : "text-gray-500 dark:text-gray-400"}`}><Radio className="w-3 h-3"/>{connection}</span> : "—"}
                  </td>
                  {(() => {
                    const ov = overview[a.id]
                    const open = (tab: Asset360Tab) => (event: React.MouseEvent) => { event.stopPropagation(); setView360({ asset: a, tab }) }
                    const chip = "inline-flex max-w-[150px] items-center gap-1.5 truncate rounded-full border px-2.5 py-1 text-[11px] font-semibold transition hover:-translate-y-px hover:shadow-sm"
                    const none = <span className="text-xs text-gray-300 dark:text-gray-600">—</span>
                    if (!ov) return <><td className="px-3 py-3.5">{none}</td><td className="px-3 py-3.5">{none}</td><td className="px-3 py-3.5">{none}</td><td className="px-3 py-3.5">{none}</td></>
                    const v = (ov.gps?.verdict ?? null) as PositionVerdict | null
                    const col = v ? positionColor(v) : ov.gps ? "#2563eb" : "#94a3b8"
                    const repair = ov.maintenance.last_maint_date ?? ov.maintenance.last_order_at
                    return (
                      <>
                        <td className="px-3 py-3.5">{ov.gps ? <button type="button" onClick={open("gps")} className={`${chip} border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900`} title="Подробнее: GPS и Карта"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: col }} />{v ? POSITION_LABEL[v] ?? v : "Есть позиция"}</button> : none}</td>
                        <td className="px-3 py-3.5">{ov.gtk ? <button type="button" onClick={open("gtk")} className={`${chip} border-violet-200 bg-violet-50 text-violet-800 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-200`} title="Подробнее: состав GTK">№ {ov.gtk.train_number ?? ov.gtk.train_gtk_id}{a.assetType === "locomotive" || a.assetType === "diesel" ? ` · ${ov.gtk.carriages} ваг.` : ""}</button> : none}</td>
                        <td className="px-3 py-3.5">{ov.scales?.last_at ? <button type="button" onClick={open("scales")} className={`${chip} border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200`} title="Подробнее: Весовая">{fmtDay(ov.scales.last_at)}{ov.scales.net_t != null ? ` · ${Math.round(ov.scales.net_t)} т` : ""}</button> : none}</td>
                        <td className="px-3 py-3.5">{repair || ov.maintenance.open_orders ? <button type="button" onClick={open("repairs")} className={`${chip} border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200`} title="Подробнее: ремонты">{repair ? fmtDay(repair) : "—"}{ov.maintenance.open_orders ? ` · ${ov.maintenance.open_orders} откр.` : ""}</button> : none}</td>
                      </>
                    )
                  })()}
                  <td className="px-4 py-3.5">
                    {a.source === "gtk" ? (
                      <span className="text-xs font-medium text-amber-700 dark:text-amber-400 whitespace-nowrap">Нет в НейроТОиР</span>
                    ) : a.source === "wialon" ? (
                      canWrite && rowUnit ? <Button size="sm" className="whitespace-nowrap" onClick={(event) => { event.stopPropagation(); setSelectedUnit(rowUnit); setShowAdd(true) }}>Создать ОС</Button> : "—"
                    ) : (
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full whitespace-nowrap ${st.cls}`}><st.icon className="w-3 h-3"/>{a.statusLabel || st.label}</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-3 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/30">
            <p className="text-xs text-gray-500">
              Страница <span className="font-semibold">{page + 1}</span> из <span className="font-semibold">{totalPages}</span>
              {" "}· Записей: <span className="font-semibold">{total}</span>
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(0)}
                disabled={page === 0}
                className="px-2 py-1 text-xs rounded border border-gray-300 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >«</button>
              <button
                onClick={() => setPage(p => Math.max(0, p - 1))}
                disabled={page === 0}
                className="px-3 py-1 text-xs rounded border border-gray-300 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >‹ Назад</button>

              {/* Page numbers */}
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const start = Math.max(0, Math.min(page - 2, totalPages - 5))
                const p = start + i
                return (
                  <button key={p} onClick={() => setPage(p)}
                    className={`w-8 h-7 text-xs rounded border transition-colors ${
                      p === page
                        ? "bg-blue-600 border-blue-600 text-white font-semibold"
                        : "border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700"
                    }`}
                  >{p + 1}</button>
                )
              })}

              <button
                onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                disabled={page >= totalPages - 1}
                className="px-3 py-1 text-xs rounded border border-gray-300 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >Вперёд ›</button>
              <button
                onClick={() => setPage(totalPages - 1)}
                disabled={page >= totalPages - 1}
                className="px-2 py-1 text-xs rounded border border-gray-300 dark:border-gray-600 disabled:opacity-40 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >»</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
