import PageHeader from '../../components/common/PageHeader'
import CookingSimulatorCard from '../../components/admin/CookingSimulatorCard'

// 조리 시간 (DUDU-116): 시뮬레이터 하나로 주방 모드 규칙과 매장별 학습 결과를 확인
export default function AdminCookingPage() {
  return (
    <div className="page">
      <PageHeader title="조리 시간" description="가게별 AI 조리 시간 예측과 주방 모드(자동 접수·바쁨) 확인" />
      <CookingSimulatorCard />
    </div>
  )
}
