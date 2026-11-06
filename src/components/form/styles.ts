export const inputCls =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 outline-none transition-colors focus:border-ink placeholder:text-muted/70'

export const numberCls =
  'tabular w-full rounded-lg border border-line bg-white px-2 py-2 text-center outline-none focus:border-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none'

export const labelCls = 'text-sm font-bold'

/** "12.5" → 12.5, 빈칸·이상한 값 → 0 */
export const toNum = (v: string) => {
  const n = parseFloat(v)
  return Number.isFinite(n) && n > 0 ? n : 0
}
