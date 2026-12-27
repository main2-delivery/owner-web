import { useEffect, useRef, useState } from 'react'
import { adminApi } from '../../api/admin/adminApi'
import { subscribeRobots } from '../../api/admin/robotStream'
import { apiErrorMessage } from '../../utils/apiError'
import type { ActiveDelivery, AdminRobot, RobotLocation } from '../../types/admin'

const REFRESH_MS = 5_000 // 상태(대기·배달 중·정비)·배터리·진행 중 배달은 위치 메시지에 없어서 5초마다 다시
const LIVE_STALE_MS = 5_000 // 이 시간 넘게 위치가 안 오면(배달 끝) 실시간 위치를 버리고 DB 위치로
const TRAIL_MAX = 120 // 지나온 길로 남길 점 수 (1초 1점 → 약 2분)

interface LiveLocation extends RobotLocation {
  receivedAt: number
}

export interface ControlRobot extends AdminRobot {
  live: RobotLocation | null // 배달·거점 복귀 중일 때만: 단계·남은 시간
}

// 관제 화면: DB 로봇 목록 + 진행 중 배달(5초) + 실시간 위치(SSE 1초) + 로봇별 지나온 길(지금 단계만)
export function useRobotControl() {
  const [robots, setRobots] = useState<AdminRobot[]>([])
  const [deliveries, setDeliveries] = useState<ActiveDelivery[]>([])
  const [live, setLive] = useState<Record<number, LiveLocation>>({})
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 로봇 id → 지나온 점들. 1초마다 늘어나서 state 대신 ref (그리기는 live 가 바뀔 때 같이 일어남)
  const trailsRef = useRef(new Map<number, [number, number][]>())
  // 로봇 id → 마지막으로 받은 단계. 단계가 바뀌면(가게로 → 고객에게) 지나온 길을 새로 시작, 거점 복귀는 안 그림 (DUDU-139)
  const phasesRef = useRef(new Map<number, RobotLocation['phase']>())

  useEffect(() => {
    let alive = true
    const load = () => {
      Promise.all([adminApi.robots(), adminApi.activeDeliveries()])
        .then(([robotList, deliveryList]) => {
          if (!alive) return
          setRobots(robotList)
          setDeliveries(deliveryList)
          setError(null)
          // 배달·거점 복귀가 끝난 로봇은 지나온 길을 지움 (다음에 움직일 때 새로 그림)
          robotList.forEach((robot) => {
            if (robot.status !== 'DELIVERING' && robot.status !== 'RETURNING') {
              trailsRef.current.delete(robot.robotId)
              phasesRef.current.delete(robot.robotId)
            }
          })
        })
        .catch((e) => {
          if (alive) setError(apiErrorMessage(e, '로봇 목록을 불러오지 못했어요'))
        })
    }
    load()
    const timer = setInterval(load, REFRESH_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  useEffect(
    () =>
      subscribeRobots({
        onLocation: (location) => {
          // 지금 단계에서 지나온 길만 그림: 갔던 길과 돌아오는 길이 겹쳐 그려지지 않게
          const phaseChanged = phasesRef.current.get(location.robotId) !== location.phase
          phasesRef.current.set(location.robotId, location.phase)
          if (location.phase === 'TO_HUB') {
            trailsRef.current.delete(location.robotId) // 거점 복귀는 길을 그리지 않음 (배달 경로만 보이게)
          } else {
            const trail = phaseChanged ? [] : (trailsRef.current.get(location.robotId) ?? [])
            const last = trail[trail.length - 1]
            if (!last || last[0] !== location.lat || last[1] !== location.lng) {
              trailsRef.current.set(location.robotId, [...trail, [location.lat, location.lng] as [number, number]].slice(-TRAIL_MAX))
            }
          }
          setLive((prev) => ({ ...prev, [location.robotId]: { ...location, receivedAt: Date.now() } }))
        },
        onConnectionChange: (value) => setConnected(value),
      }),
    [],
  )

  const now = Date.now()
  const merged: ControlRobot[] = robots.map((robot) => {
    const location = live[robot.robotId]
    if (!location || now - location.receivedAt > LIVE_STALE_MS) return { ...robot, live: null }
    return { ...robot, lat: location.lat, lng: location.lng, live: location }
  })

  return { robots: merged, deliveries, trails: trailsRef.current, connected, error }
}
