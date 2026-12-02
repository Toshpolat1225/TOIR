// One way to show an asset across the system: its name, then its inventory number as «Инв. № …».
// Inline (select options, plain text): «Название · Инв. № 37539». Blocks: use components/fixed-assets/asset-title.tsx.

export function assetInline(name?: string | null, invNumber?: string | null): string {
  const n = (name ?? "").trim()
  const inv = (invNumber ?? "").trim()
  if (n && inv) return `${n} · Инв. № ${inv}`
  if (inv) return `Инв. № ${inv}`
  return n || "—"
}
