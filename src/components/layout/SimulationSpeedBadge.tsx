import { useSimulationSpeed } from '../../hooks/simulation/useSimulationSpeed'

// 상단 바: 시연 배속이 켜져 있으면 "×20 시연 중" (DUDU-58). 실제 속도(×1)면 안 보임
// 배속 변경은 관리자 관제 화면에서만
export default function SimulationSpeedBadge() {
  const speed = useSimulationSpeed()
  if (speed <= 1) return null
  return (
    <span className="top-pill sim-pill" title={`조리·배달 시간이 ${speed}배 빠르게 흘러요 (조리 15분 → 실제 ${Math.round((15 * 60) / speed)}초)`}>
      ⏩ ×{speed} 시연 중
    </span>
  )
}
