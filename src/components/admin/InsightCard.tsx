import { useCallback, useEffect, useState } from 'react'
import { churnApi, type Insight } from '../../api/admin/churnApi'
import { apiErrorMessage } from '../../utils/apiError'

// 오늘의 운영 인사이트 (DUDU-131). 오늘 vs 어제 숫자 + 이탈 예측 결과를 ml-python 이 Gemini 로 "할 일 3가지"로 바꿈
// LLM 이 꺼져 있거나 늦으면 규칙 문구로 대신 (source = rules). 서버가 1시간 캐시 → "다시 만들기"는 캐시를 버림
export default function InsightCard() {
  const [insight, setInsight] = useState<Insight | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback((refresh: boolean) => {
    setBusy(true)
    setError(null)
    const request = refresh ? churnApi.refreshInsight() : churnApi.insight()
    request
      .then(setInsight)
      .catch((e) => setError(apiErrorMessage(e, '인사이트를 만들지 못했어요')))
      .finally(() => setBusy(false))
  }, [])

  useEffect(() => {
    load(false)
  }, [load])

  return (
    <section className="card insight-card">
      <div className="between">
        <h3>오늘 할 일 3가지</h3>
        <div className="insight-meta">
          {insight && (
            <span className="muted">
              {insight.source === 'llm' ? 'AI 분석' : '규칙 문구'} · {insight.generatedAt.slice(11, 16)} 생성
            </span>
          )}
          <button type="button" className="btn btn-sm btn-outline" disabled={busy} onClick={() => load(true)}>
            {busy ? '만드는 중…' : '다시 만들기'}
          </button>
        </div>
      </div>
      {error && <p className="notice">{error}</p>}
      {insight && (
        <ol className="insight-list">
          {insight.actions.map((a, i) => (
            <li key={i}>
              <strong>{a.title}</strong>
              <p className="muted">{a.evidence}</p>
              <p>{a.action}</p>
            </li>
          ))}
        </ol>
      )}
      {insight?.source === 'rules' && insight.fallbackReason && (
        <p className="muted">AI 대신 규칙으로 만들었어요 ({insight.fallbackReason})</p>
      )}
    </section>
  )
}
