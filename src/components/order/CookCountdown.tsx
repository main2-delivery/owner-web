import { useEffect, useState } from 'react'
import { useSimulationSpeed } from '../../hooks/simulation/useSimulationSpeed'

interface Props {
  readyAt: string // 조리 완료 예정 시각 (실제 시각, 서버가 조리 시간 ÷ 배속으로 계산)
}

// 조리 중 카드: 남은 조리 시간을 가상 시간으로 (DUDU-58 toVirtual)
// 배속 20이면 실제 45초 남았을 때 "15:00"으로 보이고 20배 빠르게 줄어듦. 배속 1이면 실제 남은 시간 그대로
export default function CookCountdown({ readyAt }: Props) {
  const speed = useSimulationSpeed()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    // 배속이 크면 1초에 20초씩 뛰어 보여서 더 자주 그림
    const timer = setInterval(() => setNow(Date.now()), speed > 1 ? 250 : 1000)
    return () => clearInterval(timer)
  }, [speed])

  const realLeft = new Date(readyAt).getTime() - now
  if (Number.isNaN(realLeft)) return null
  const left = Math.round((realLeft * speed) / 1000)
  if (left <= 0) return <span className="cook-countdown over">예정 시간 지남</span>

  const m = Math.floor(left / 60)
  const s = String(left % 60).padStart(2, '0')
  return <span className="cook-countdown">남은 {m}:{s}</span>
}
