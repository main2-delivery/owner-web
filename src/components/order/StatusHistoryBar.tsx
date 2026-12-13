import type { OrderHistory } from '../../types/order'

// 접수 = 조리 시작이라 '조리 시작' 단계는 따로 두지 않는다 (2026-11-29 팀장 결정)
const STEPS: { key: keyof OrderHistory; label: string }[] = [
  { key: 'orderedAt', label: '주문' },
  { key: 'acceptedAt', label: '접수·조리' },
  { key: 'cookedAt', label: '조리 완료' },
  { key: 'pickedUpAt', label: '픽업' },
]

export default function StatusHistoryBar({ history }: { history: OrderHistory }) {
  return (
    <ol className="history-bar">
      {STEPS.map((s) => (
        <li key={s.key} className={history[s.key] ? 'done' : ''}>
          <strong>{s.label}</strong>
          <span>{history[s.key] ?? '—'}</span>
        </li>
      ))}
    </ol>
  )
}
