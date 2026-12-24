import { useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import Pill from '../../components/common/Pill'
import RobotMap from '../../components/admin/RobotMap'
import DispatchStrategyCard from '../../components/admin/DispatchStrategyCard'
import WeatherCard from '../../components/admin/WeatherCard'
import SimulationSpeedCard from '../../components/admin/SimulationSpeedCard'
import CookingModelCard from '../../components/admin/CookingModelCard'
import CookingSimulatorCard from '../../components/admin/CookingSimulatorCard'
import DispatchCompareCard from '../../components/admin/DispatchCompareCard'
import { useRobotControl } from '../../hooks/admin/useRobotControl'
import { ROBOT_STATUS, robotColor } from '../../constants/admin'

// 로봇 줄의 진행 문구: 가게로 (가게 이름) / 고객에게 / 거점으로
function phaseText(phase: string, storeName: string) {
  if (phase === 'TO_STORE') return `가게로 (${storeName})`
  if (phase === 'TO_HUB') return '거점으로'
  return '고객에게'
}

function remainText(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}분 ${s}초` : `${s}초`
}

// 로봇 관제 (DUDU-53 C2): 지도 + 로봇 목록 + 시연 배속(DUDU-58) + 날씨(DUDU-127) + 배차 방식 바꾸기 + 방식 비교
export default function AdminControlPage() {
  const { robots, deliveries, trails, connected, error } = useRobotControl()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const delivering = robots.filter((r) => r.status === 'DELIVERING').length
  const charging = robots.filter((r) => r.status === 'RETURNING' || r.status === 'CHARGING').length
  const waiting = deliveries.filter((d) => d.status === 'WAITING').length
  const storeOf = (robotId: number) => deliveries.find((d) => d.robotId === robotId)?.storeName ?? '가게'

  return (
    <div className="page">
      <PageHeader
        title="로봇 관제"
        description={`${connected ? '실시간 연결됨' : '실시간 연결 중…'} · 배달 중 ${delivering} / ${robots.length}대 · 복귀·충전 ${charging}대 · 배차 대기 ${waiting}건`}
      />
      {error && <p className="notice">{error}</p>}

      <div className="row">
        <section className="card grow">
          <RobotMap
            robots={robots}
            deliveries={deliveries}
            trails={trails}
            selectedId={selectedId}
            onSelect={(robotId) => setSelectedId(robotId)}
          />
          <p className="muted">로봇 색 = 그 로봇의 가게(🏪)·집(🏠)·길 색 · 실선 = 지나온 길 · 점선 = 남은 길 · 흐린 점선 = 가게 다음 집까지</p>
        </section>
        <div className="admin-side">
          <SimulationSpeedCard />
          <WeatherCard />
          <DispatchStrategyCard />
          <CookingModelCard />
          <section className="card">
            <div className="between">
              <h3>로봇</h3>
              <span className="muted">위치 1초 · 상태 5초마다</span>
            </div>
            <div className="robot-list">
              {robots.map((r) => (
                <button
                  key={r.robotId}
                  type="button"
                  className={`robot-row${r.robotId === selectedId ? ' selected' : ''}`}
                  onClick={() => setSelectedId(r.robotId)}
                >
                  <strong>
                    {r.status === 'DELIVERING' && <i className="robot-swatch" style={{ background: robotColor(r.robotId) }} />}
                    {r.name}
                  </strong>
                  <Pill tone={ROBOT_STATUS[r.status].tone}>{ROBOT_STATUS[r.status].label}</Pill>
                  <span className="muted">
                    배터리 {r.battery}%
                  </span>
                  <span className="muted">
                    {r.live
                      ? `${phaseText(r.live.phase, storeOf(r.robotId))} · 도착 ${remainText(r.live.remainingSeconds)}`
                      : ''}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      <CookingSimulatorCard />
      <DispatchCompareCard />
    </div>
  )
}
