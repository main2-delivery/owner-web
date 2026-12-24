// 조리 시간 모델을 어떻게 학습했고 얼마나 나아졌는지 (DUDU-116, 발표·관리자 설명용)
// 숫자 출처: ml-python eval/cooking/COOKING_MODEL_GUIDE.md "담당자가 제공한 Colab 결과" (합성 10만 건, 테스트 1만 5천 건)
// 기존 식 MAE 는 저장된 값이 없어 "LightGBM 3.7626분 = 기존 대비 45.2488% 개선"에서 거꾸로 계산 (약 6.87분)
const MODEL_MAE = 3.7626
const IMPROVE = 0.452488
const OLD_MAE = MODEL_MAE / (1 - IMPROVE)

const STEPS = [
  { title: '데이터', body: '합성 주문 10만 건 (실제 배달 데이터가 없어 가게·메뉴·시간대 분포로 생성)' },
  { title: '나누기', body: '학습 8만 5천 건 · 테스트 1만 5천 건 (테스트는 학습에 안 씀)' },
  { title: '학습', body: 'LightGBM 두 개: 보통 걸리는 시간(P50)·넉넉한 시간(P75). 트리 120개 · 학습률 0.055 · 잎 23개' },
  { title: '비교', body: '같은 테스트 주문으로 기존 계산식(8분 + 메뉴 2분 + 조리 중 4분 + 피크 3분)과 오차 비교' },
]

const FEATURES = ['업종', '메뉴 수', '총 수량', '조리 중 주문 수', '접수 대기 수', '시간', '요일', '주말', '피크 시간', '최근 10분 주문 수', '가게 최근 30건 중앙값', '가게 최근 30건 75%', '업종 최근 100건 중앙값']

export default function CookingModelTrainingCard() {
  return (
    <section className="card cooking-train">
      <div className="between">
        <h3>조리 시간 모델 · 어떻게 학습했나</h3>
        <span className="muted">LightGBM · 파이썬 AI 서버(ml-python)</span>
      </div>

      <ol className="cooking-train-steps">
        {STEPS.map((s, i) => (
          <li key={s.title}>
            <b>
              {i + 1}. {s.title}
            </b>
            <span>{s.body}</span>
          </li>
        ))}
      </ol>

      <div className="cooking-train-kpis">
        <div>
          <span className="muted">평균 오차 (P50)</span>
          <strong>{MODEL_MAE.toFixed(2)}분</strong>
        </div>
        <div>
          <span className="muted">기존 계산식 대비</span>
          <strong className="is-good">오차 {Math.round(IMPROVE * 1000) / 10}% ↓</strong>
        </div>
        <div>
          <span className="muted">5분 이내로 맞춘 주문</span>
          <strong>75.8%</strong>
        </div>
        <div>
          <span className="muted">넉넉한 시간(P75) 안에 끝난 주문</span>
          <strong>74.3%</strong>
        </div>
      </div>

      <div className="cooking-model-bars is-wide">
        <div className="between">
          <b>테스트 1만 5천 건 평균 오차</b>
          <span className="muted">작을수록 정확</span>
        </div>
        {[
          { label: '기존 계산식', value: OLD_MAE, isNew: false },
          { label: 'LightGBM', value: MODEL_MAE, isNew: true },
        ].map((b) => (
          <div key={b.label} className="cooking-model-bar">
            <span>{b.label}</span>
            <div className="cooking-model-bar-track">
              <div className={`cooking-model-bar-fill${b.isNew ? ' is-new' : ''}`} style={{ width: `${(b.value / OLD_MAE) * 100}%` }} />
            </div>
            <b>{b.value.toFixed(1)}분</b>
          </div>
        ))}
        <p className="muted">기존 계산식 값은 "45.2% 개선"에서 거꾸로 계산한 값이에요</p>
      </div>

      <div>
        <b>입력 13개</b>
        <div className="cooking-train-features">
          {FEATURES.map((f) => (
            <span key={f}>{f}</span>
          ))}
        </div>
      </div>

      <p className="muted">
        서비스 중에는 완료 주문 30건마다 다시 학습하고, 같은 검증 주문으로 비교해 오차가 줄 때만 새 모델로 바꿔요 (옆 카드: 재학습 현황, 아래 카드: 이 규칙이 맞는지 검증한 실험)
      </p>
    </section>
  )
}
