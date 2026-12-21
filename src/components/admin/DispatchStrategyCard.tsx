import { useEffect, useState } from 'react'
import { adminApi } from '../../api/admin/adminApi'
import { apiErrorMessage } from '../../utils/apiError'
import { DISPATCH_METHODS } from '../../constants/admin'

// 배차 방식 바꾸기 (DUDU-53, #39). 배달 서버 설정이라 업주 서버를 거쳐 호출 → 배달 서버가 꺼져 있으면 503 문구
// 바꾸면 다음 배차(5초 주기)부터 적용, 누가 언제 바꿨는지 감사 로그에 남음
export default function DispatchStrategyCard() {
  const [method, setMethod] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    adminApi
      .dispatchStrategy()
      .then((current) => setMethod(current))
      .catch((e) => setError(apiErrorMessage(e, '배차 방식을 불러오지 못했어요')))
  }, [])

  const change = (next: string) => {
    if (next === method || saving) return
    setSaving(true)
    setError(null)
    adminApi
      .changeDispatchStrategy(next)
      .then((saved) => setMethod(saved))
      .catch((e) => setError(apiErrorMessage(e, '배차 방식을 바꾸지 못했어요')))
      .finally(() => setSaving(false))
  }

  const current = DISPATCH_METHODS.find((m) => m.value === method)
  return (
    <section className="card">
      <h3>배차 방식</h3>
      <div className="segmented">
        {DISPATCH_METHODS.map((m) => (
          <button key={m.value} type="button" className={m.value === method ? 'active' : ''} disabled={saving} onClick={() => change(m.value)}>
            {m.label}
          </button>
        ))}
      </div>
      <p className="muted">{current ? current.desc : '불러오는 중이에요'}</p>
      {error && <p className="notice">{error}</p>}
    </section>
  )
}
