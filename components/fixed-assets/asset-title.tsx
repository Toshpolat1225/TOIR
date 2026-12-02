// Same look as the «Наименование / Номер» column of the asset reference: name in bold, «Инв. № …» under it.
export function AssetTitle({ name, invNumber, className = "" }: { name?: string | null; invNumber?: string | null; className?: string }) {
  const inv = (invNumber ?? "").trim()
  return (
    <span className={`block min-w-0 ${className}`}>
      <span className="block truncate font-semibold text-gray-900 dark:text-white">{name || "—"}</span>
      {inv && <span className="block truncate text-xs text-gray-400 dark:text-gray-500">Инв. № {inv}</span>}
    </span>
  )
}
