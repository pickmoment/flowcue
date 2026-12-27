const number = (n: string) => Math.max(0, Math.floor(+n || 0))
export function Num({
  label,
  n,
  set,
  max = 86400,
}: {
  label: string
  n: number
  set: (n: number) => void
  max?: number
}) {
  return (
    <label className="num">
      <input
        type="number"
        min="0"
        max={max}
        inputMode="numeric"
        value={n || ''}
        placeholder="0"
        onFocus={(e) => e.target.select()}
        onChange={(e) => set(Math.min(max, number(e.target.value)))}
      />
      {label}
    </label>
  )
}
