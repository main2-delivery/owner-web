import PageHeader from '../../components/common/PageHeader'
import CookingSimulatorCard from '../../components/admin/CookingSimulatorCard'
import CookingModelTrainingCard from '../../components/admin/CookingModelTrainingCard'
import CookingModelCard from '../../components/admin/CookingModelCard'
import CookingRetrainExperimentCard from '../../components/admin/CookingRetrainExperimentCard'

// 조리 시간 (DUDU-116): ① 시뮬레이터로 주방 모드 규칙 확인 ② 모델을 어떻게 학습했고 얼마나 나아졌는지 + 재학습 현황 ③ 재학습 검증 실험
export default function AdminCookingPage() {
  return (
    <div className="page">
      <PageHeader title="조리 시간" description="AI 조리 시간 예측 · 주방 모드(자동 접수·바쁨) 확인과 모델 학습 결과" />
      <CookingSimulatorCard />
      <div className="cooking-page-model">
        <CookingModelTrainingCard />
        <CookingModelCard />
      </div>
      <CookingRetrainExperimentCard />
    </div>
  )
}
