import { toYmd } from '../../utils/format'
import type { DateRange } from '../../types/admin'

// 조회 기간 고르기: 오늘 / 7일 / 30일 버튼 + 직접 고르기(날짜 두 칸). 서버 제한이 90일이라 그 안에서
const PRESETS = [
  { label: '오늘', days: 1 },
  { label: '7일', days: 7 },
  { label: '30일', days: 30 },
]

// 오늘을 포함해 days 일 (7일 = 6일 전 ~ 오늘)
export function presetRange(days: number): DateRange {
  const to = new Date()
  const from = new Date()
  from.setDate(to.getDate() - (days - 1))
  return { from: toYmd(from), to: toYmd(to) }
}

export default function PeriodPicker({ value, onChange }: { value: DateRange; onChange: (range: DateRange) => void }) {
  return (
    <div className="admin-period">
      <div className="segmented">
        {PRESETS.map((p) => {
          const range = presetRange(p.days)
          const active = range.from === value.from && range.to === value.to
          return (
            <button key={p.label} type="button" className={active ? 'active' : ''} onClick={() => onChange(range)}>
              {p.label}
            </button>
          )
        })}
      </div>
      <input
        type="date"
        className="input admin-date"
        value={value.from}
        max={value.to}
        onChange={(e) => e.target.value && onChange({ ...value, from: e.target.value })}
      />
      <span className="muted">~</span>
      <input
        type="date"
        className="input admin-date"
        value={value.to}
        min={value.from}
        max={toYmd(new Date())}
        onChange={(e) => e.target.value && onChange({ ...value, to: e.target.value })}
      />
    </div>
  )
}
