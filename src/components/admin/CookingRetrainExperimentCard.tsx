// 자동 재학습 검증 실험 결과 (DUDU-116). 출처: ml-python eval/cooking/retrain_experiment.py (가게 20곳, seed 1000~1019)
// 결과 파일 eval/cooking/retrain_experiment_result.json 의 값을 그대로 옮김 (실험을 다시 돌리면 여기도 바꿀 것)
//   before/after: 늘 6분 느린 가게의 평균 오차 (slow/30)
//   keep: 차이 없는 가게에서 모델을 그대로 둔 회차 비율 = 100 - same/주기 promote_rate
const BEFORE = 6.44
const AFTER = 4.19
const FLOOR = 3.77 // 잡음 한계: 어떤 모델도 이 밑으로는 못 내려감
const IMPROVE = 34.9

const INTERVALS = [
  { interval: 10, improve: 38.5, keep: 74.7 },
  { interval: 20, improve: 33.7, keep: 72.1 },
  { interval: 30, improve: 34.9, keep: 81.0 },
  { interval: 50, improve: 34.9, keep: 75.0 },
]

const MAX = 7 // 막대 눈금 (분)
const w = (v: number) => `${(v / MAX) * 100}%`

export default function CookingRetrainExperimentCard() {
  return (
    <section className="card cooking-exp">
      <div className="between">
        <h3>자동 재학습 검증 실험</h3>
        <span className="muted">정답을 아는 가짜 가게 20곳 · 서버와 같은 재학습</span>
      </div>

      <div className="cooking-exp-grid">
        <div className="cooking-exp-box">
          <h4>① 늘 6분 느린 가게, 재학습하면?</h4>
          <div className="cooking-exp-chart">
            {[
              { label: '재학습 전', v: BEFORE, cls: '' },
              { label: '재학습 후', v: AFTER, cls: ' is-new' },
            ].map((b) => (
              <div key={b.label} className="cooking-exp-row">
                <span>{b.label}</span>
                <div className="cooking-exp-track">
                  <div className={`cooking-exp-fill${b.cls}`} style={{ width: w(b.v) }} />
                  <div className="cooking-exp-floor" style={{ left: w(FLOOR) }} />
                </div>
                <strong>{b.v.toFixed(1)}분</strong>
              </div>
            ))}
            <p className="muted cooking-exp-legend">
              <i className="cooking-exp-floor-key" /> 잡음 한계 {FLOOR.toFixed(1)}분 — 이 밑으로 안 내려가면 계산 정상
            </p>
          </div>
          <p className="cooking-exp-big">
            평균 오차 <b>{IMPROVE.toFixed(0)}% ↓</b>
          </p>
        </div>

        <div className="cooking-exp-box">
          <h4>② 몇 건마다 재학습할까?</h4>
          <table className="table">
            <thead>
              <tr>
                <th>주기</th>
                <th>오차 감소</th>
                <th>안정성</th>
              </tr>
            </thead>
            <tbody>
              {INTERVALS.map((r) => (
                <tr key={r.interval} className={r.interval === 30 ? 'is-current' : undefined}>
                  <td>
                    {r.interval}건{r.interval === 30 && ' ★ 지금'}
                  </td>
                  <td>{r.improve.toFixed(0)}% ↓</td>
                  <td>
                    <div className="cooking-exp-mini">
                      <div style={{ width: `${r.keep}%` }} />
                    </div>
                    {r.keep.toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted">안정성 = 바꿀 필요 없는 가게에서 모델을 그대로 둔 비율 (높을수록 좋음)</p>
          <p className="cooking-exp-big">
            <b>30건</b> = 오차 감소는 비슷, 안정성 가장 높음
          </p>
        </div>
      </div>
    </section>
  )
}
