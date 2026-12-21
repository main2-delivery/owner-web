import { useEffect, useState } from 'react'
import { adminApi } from '../../api/admin/adminApi'
import { subscribeRobots } from '../../api/admin/robotStream'
import { apiErrorMessage } from '../../utils/apiError'
import type { AdminRobot, RobotLocation } from '../../types/admin'

const ROBOT_REFRESH_MS = 5_000 // 상태(대기·배달 중·정비)·배터리는 위치 메시지에 없어서 목록을 5초마다 다시
const LIVE_STALE_MS = 5_000 // 이 시간 넘게 위치가 안 오면(배달 끝) 실시간 위치를 버리고 DB 위치로

interface LiveLocation extends RobotLocation {
  receivedAt: number
}

export interface ControlRobot extends AdminRobot {
  live: RobotLocation | null // 배달 중일 때만: 단계·남은 시간
}

// 관제 화면 로봇: DB 목록(5초) + 실시간 위치(SSE 1초)를 합침
export function useRobotControl() {
  const [robots, setRobots] = useState<AdminRobot[]>([])
  const [live, setLive] = useState<Record<number, LiveLocation>>({})
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const load = () => {
      adminApi
        .robots()
        .then((list) => {
          if (!alive) return
          setRobots(list)
          setError(null)
        })
        .catch((e) => {
          if (alive) setError(apiErrorMessage(e, '로봇 목록을 불러오지 못했어요'))
        })
    }
    load()
    const timer = setInterval(load, ROBOT_REFRESH_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [])

  useEffect(
    () =>
      subscribeRobots({
        onLocation: (location) => setLive((prev) => ({ ...prev, [location.robotId]: { ...location, receivedAt: Date.now() } })),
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

  return { robots: merged, connected, error }
}
