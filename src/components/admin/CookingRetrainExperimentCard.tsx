// 자동 재학습 검증 실험 결과 (DUDU-116). 출처: ml-python eval/cooking/retrain_experiment.py (가게 20곳, seed 1000~1019)
// 결과 파일 eval/cooking/retrain_experiment_result.json 의 값을 그대로 옮김 (실험을 다시 돌리면 여기도 바꿀 것)
type Row = { interval: number; start: number; final: number; improve: number; promote: number; worse: number }

const FLOOR = 3.77 // 잡음 하한: 어떤 모델도 이 밑으로는 못 내려감 (원본 테스트 MAE 3.76분과 같은 잡음)

const SLOW: Row[] = [
  { interval: 10, start: 6.44, final: 3.96, improve: 38.5, promote: 29.3, worse: 0 },
  { interval: 20, start: 6.44, final: 4.27, improve: 33.7, promote: 41.4, worse: 0 },
  { interval: 30, start: 6.44, final: 4.19, improve: 34.9, promote: 39.0, worse: 0 },
  { interval: 50, start: 6.44, final: 4.19, improve: 34.9, promote: 38.3, worse: 0 },
]
const SAME: Row[] = [
  { interval: 10, start: 3.77, final: 3.95, improve: -4.8, promote: 25.3, worse: 75 },
  { interval: 20, start: 3.77, final: 4.17, improve: -10.5, promote: 27.9, worse: 90 },
  { interval: 30, start: 3.77, final: 3.91, improve: -3.6, promote: 19.0, worse: 45 },
  { interval: 50, start: 3.77, final: 3.94, improve: -4.5, promote: 25.0, worse: 60 },
]

function Table({ rows, control }: { rows: Row[]; control?: boolean }) {
  return (
    <table className="table">
      <thead>
        <tr>
          <th>재학습 주기</th>
          <th>평균 오차 처음 → 끝</th>
          <th>변화</th>
          <th>{control ? '잘못 교체한 회차' : '교체한 회차'}</th>
          {control && <th>나빠진 가게</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.interval} className={r.interval === 30 ? 'is-current' : undefined}>
            <td>
              {r.interval}건{r.interval === 30 && ' (지금)'}
            </td>
            <td>
              {r.start.toFixed(2)} → {r.final.toFixed(2)}분
            </td>
            <td className={r.improve > 0 ? 'is-good' : 'is-bad'}>
              {r.improve > 0 ? `${r.improve}% ↓` : `${-r.improve}% ↑`}
            </td>
            <td>{r.promote}%</td>
            {control && <td>{r.worse}%</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default function CookingRetrainExperimentCard() {
  return (
    <section className="card cooking-exp">
      <div className="between">
        <h3>자동 재학습 검증 실험</h3>
        <span className="muted">가짜 가게 20곳 × 완료 150건 · 서버와 같은 재학습·교체 규칙</span>
      </div>
      <p className="muted">
        정답을 아는 가게를 만들어서 재학습이 차이를 찾아내는지 봤어요. 실제 조리 시간 = AI 예측 + 가게 차이 + 잡음(실제 모델 오차와 같은
        크기). 잡음이 있어서 어떤 모델도 <b>{FLOOR}분</b> 밑으로는 못 내려가요 → 결과가 이보다 낮으면 실험이 잘못된 것
      </p>

      <div className="cooking-exp-grid">
        <div>
          <h4>① 늘 6분 느린 가게 → 오차가 줄어드나?</h4>
          <Table rows={SLOW} />
          <p className="cooking-exp-verdict is-good">
            ✔ 오차 6.44분 → 약 4.2분 (35% ↓), 하한 {FLOOR}분 근처까지. 하한 밑으로 내려간 경우 없음 → 평가 정상
          </p>
        </div>
        <div>
          <h4>② 차이 없는 가게(대조군) → 안 바꾸나?</h4>
          <Table rows={SAME} control />
          <p className="cooking-exp-verdict is-bad">
            ⚠ 바꿀 이유가 없는데 19~28% 회차가 교체돼 오차가 조금 나빠짐. 검증 주문(3~15건)이 적어 잡음이 교체 기준(0.5% 개선)을 통과
          </p>
        </div>
      </div>

      <div className="cooking-exp-summary">
        <b>정리</b>
        <span>· 재학습은 실제 차이가 있을 때 오차를 약 35% 줄임 (잡음 하한까지 거의 도달)</span>
        <span>· 30건 주기: 개선은 다른 주기와 비슷하고, 대조군에서 잘못 교체가 가장 적음(19%) → 지금 설정의 근거</span>
        <span>· 남은 문제: 차이가 없을 때도 가끔 교체됨 → 다음 단계로 교체 기준(개선 폭·검증 건수) 강화 후 같은 실험으로 확인</span>
      </div>
    </section>
  )
}
