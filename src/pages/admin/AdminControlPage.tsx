import { useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import Pill from '../../components/common/Pill'
import RobotMap from '../../components/admin/RobotMap'
import DispatchStrategyCard from '../../components/admin/DispatchStrategyCard'
import DispatchCompareCard from '../../components/admin/DispatchCompareCard'
import { useRobotControl } from '../../hooks/admin/useRobotControl'
import { ROBOT_STATUS, ROBOT_TYPE_LABEL } from '../../constants/admin'

function remainText(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return m > 0 ? `${m}분 ${s}초` : `${s}초`
}

// 로봇 관제 (DUDU-53 C2): 지도 + 로봇 목록 + 배차 방식 바꾸기 + 방식 비교
export default function AdminControlPage() {
  const { robots, connected, error } = useRobotControl()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const delivering = robots.filter((r) => r.status === 'DELIVERING').length

  return (
    <div className="page">
      <PageHeader
        title="로봇 관제"
        description={`${connected ? '실시간 연결됨' : '실시간 연결 중…'} · 배달 중 ${delivering} / ${robots.length}대`}
      />
      {error && <p className="notice">{error}</p>}

      <div className="row">
        <section className="card grow">
          <RobotMap robots={robots} selectedId={selectedId} onSelect={(robotId) => setSelectedId(robotId)} />
        </section>
        <div className="admin-side">
          <DispatchStrategyCard />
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
                  <strong>{r.name}</strong>
                  <Pill tone={ROBOT_STATUS[r.status].tone}>{ROBOT_STATUS[r.status].label}</Pill>
                  <span className="muted">
                    {ROBOT_TYPE_LABEL[r.type]} · 배터리 {r.battery}%
                  </span>
                  <span className="muted">
                    {r.live ? `${r.live.phase === 'TO_STORE' ? '가게로' : '고객에게'} · 도착 ${remainText(r.live.remainingSeconds)}` : ''}
                  </span>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>

      <DispatchCompareCard />
    </div>
  )
}
