import { useCallback, useEffect, useState } from 'react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PageHeader from '../../components/common/PageHeader'
import { churnApi, type ChurnModelScore, type ChurnOverview } from '../../api/admin/churnApi'
import { CHART_COLOR } from '../../constants/admin'
import { apiErrorMessage } from '../../utils/apiError'

const IMPORTANCE_TOP = 8
const MODEL_LABEL: Record<ChurnModelScore['name'], string> = {
  logistic: '로지스틱 회귀',
  random_forest: '랜덤포레스트',
  lightgbm: 'LightGBM',
}
const pct = (v: number) => `${Math.round(v * 100)}%`

function riskTone(p: number) {
  if (p >= 0.8) return 'pill pill-red' // 위험 80~90%
  if (p >= 0.6) return 'pill pill-yellow' // 주의 60~80%
  return 'pill pill-gray'
}

// 고객 이탈 예측 (DUDU-130). 최근 60일 행동 로그로 "앞으로 30일 동안 주문 안 할 확률"
// 목록·집계는 60~90%만 (DUDU-140). 90% 이상은 이미 떠난 고객이라 쿠폰을 보내도 돌아올 가능성이 낮음
// 매일 07시 자동 + 버튼으로 바로. 업주 서버가 행동 로그 CSV 를 S3 에 올리면 ml-python 이 모델 3개를 비교해
// 테스트 AUC 1등으로 예측 → 결과 CSV 를 다시 올리고, 업주 서버가 DB 에 저장 (최근 30번)
export default function AdminChurnPage() {
  const [data, setData] = useState<ChurnOverview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(() => {
    churnApi
      .overview(50)
      .then(setData)
      .catch((e) => setError(apiErrorMessage(e, '이탈 예측 결과를 불러오지 못했어요')))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const run = () => {
    if (busy) return
    setBusy(true)
    setError(null)
    churnApi
      .run()
      .then(setData)
      .catch((e) => setError(apiErrorMessage(e, '예측하지 못했어요')))
      .finally(() => setBusy(false))
  }

  const R = data?.run ?? null
  const importanceBars = Object.entries(R?.importance ?? {})
    .slice(0, IMPORTANCE_TOP)
    .map(([label, value]) => ({ label, value: Math.round(value * 1000) / 10 }))

  return (
    <div className="page">
      <PageHeader title="이탈 예측" description="최근 60일 행동 로그로 앞으로 30일 동안 주문하지 않을 확률. 매일 07시 자동">
        <button type="button" className="btn btn-primary btn-md" disabled={busy} onClick={() => run()}>
          {busy ? '예측 중…' : '지금 다시 예측'}
        </button>
      </PageHeader>
      {error && <p className="notice">{error}</p>}
      {data && !R && <p className="notice">아직 예측한 적이 없어요. 위 버튼으로 첫 예측을 돌려 주세요</p>}

      {R && (
        <>
          <div className="kpis">
            <Kpi label="이탈 위험 높음" value={`${data?.highRisk ?? 0}명`} note={`80~90% · 주의(60~80%) ${data?.mediumRisk ?? 0}명`} />
            <Kpi label="AUC" value={R.auc.toFixed(2)} note={`${MODEL_LABEL[R.bestModel] ?? R.bestModel} · 0.5 = 찍기, 1 = 완벽`} />
            <Kpi
              label="상위 10% 적중"
              value={pct(R.top10Precision)}
              note={`전체 이탈 비율 ${pct(R.baseRate)}보다 높을수록 좋음`}
            />
            <Kpi
              label="마지막 예측"
              value={R.ranAt.slice(5, 16).replace('T', ' ')}
              note={`${R.triggerType === 'MANUAL' ? '수동' : '자동'} · 학습 ${R.trainRows}명 · 예측 ${R.predictRows}명`}
            />
          </div>

          <section className="card">
            <div className="between">
              <h3>모델 비교</h3>
              <span className="muted">
                테스트 {R.testRows.toLocaleString('ko-KR')}명 기준 · AUC 가 가장 높은 모델로 예측 · 폴더 <code>churn/{R.runKey}</code>
              </span>
            </div>
            <table className="admin-table">
              <thead>
                <tr>
                  <th>모델</th>
                  <th>AUC</th>
                  <th>상위 10% 적중</th>
                  <th>F1</th>
                  <th>학습 정확도</th>
                  <th>테스트 정확도</th>
                  <th>학습 시간</th>
                </tr>
              </thead>
              <tbody>
                {R.models.map((m) => (
                  <tr key={m.name}>
                    <td>
                      {MODEL_LABEL[m.name] ?? m.name} {m.name === R.bestModel && <span className="pill pill-orange">선택</span>}
                    </td>
                    <td>{m.auc.toFixed(3)}</td>
                    <td>{pct(m.top10Precision)}</td>
                    <td>{m.f1.toFixed(3)}</td>
                    <td>{pct(m.trainAcc)}</td>
                    <td>
                      {pct(m.testAcc)}
                      {m.trainAcc - m.testAcc >= 0.1 && <span className="pill pill-red">과적합</span>}
                    </td>
                    <td>{m.seconds.toFixed(2)}초</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <div className="row">
            <section className="card grow">
              <div className="between">
                <h3>이탈 위험 고객</h3>
                <span className="muted">60~90% · 확률 높은 순 {data?.customers.length ?? 0}명</span>
              </div>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>고객</th>
                    <th>이탈 확률</th>
                    <th>이유</th>
                    <th>60일 주문</th>
                    <th>마지막 주문</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.customers ?? []).map((c) => (
                    <tr key={c.userId}>
                      <td>
                        {c.nickname ?? '-'} <span className="muted">#{c.userId}</span>
                      </td>
                      <td>
                        <span className={riskTone(c.probability)}>{pct(c.probability)}</span>
                      </td>
                      <td className="log-detail">{c.reasons}</td>
                      <td>{c.orders}건</td>
                      <td>{Math.round(c.daysSinceLastOrder)}일 전</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section className="card" style={{ flex: '0 0 360px' }}>
              <div className="between">
                <h3>{MODEL_LABEL[R.bestModel] ?? R.bestModel}이 많이 본 행동</h3>
                <span className="muted">%</span>
              </div>
              <ResponsiveContainer width="100%" height={importanceBars.length * 30 + 30}>
                <BarChart data={importanceBars} layout="vertical" margin={{ left: 8, right: 16 }}>
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="label" width={130} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v) => [`${Number(v).toFixed(1)}%`, '비중']} />
                  <Bar dataKey="value" fill={CHART_COLOR.primary} radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
              <p className="muted">
                모델 <code>{R.modelVersion}</code>
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <section className="card kpi">
      <span className="muted strong">{label}</span>
      <strong>{value}</strong>
      <span className="muted">{note}</span>
    </section>
  )
}
