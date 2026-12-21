import { useEffect, useRef, useState } from 'react'
import { loadKakaoMaps, type KakaoMap, type KakaoMaps, type KakaoOverlay } from '../../utils/kakaoMap'
import type { ControlRobot } from '../../hooks/admin/useRobotControl'

const DEFAULT_CENTER = { lat: 37.3845, lng: 126.935 } // 시연 장소 명학역 (로봇이 아직 없을 때만)

interface Pin {
  overlay: KakaoOverlay
  el: HTMLDivElement
}

interface Props {
  robots: ControlRobot[]
  selectedId: number | null
  onSelect: (robotId: number) => void
}

// 관제 지도 (카카오맵). 로봇마다 이름표 핀 하나 (색 = 상태)
// 위치가 1초마다 바뀌어도 지도를 다시 그리지 않고 핀 위치만 옮김 (React 가 아니라 카카오 오버레이를 직접 다룸)
export default function RobotMap({ robots, selectedId, onSelect }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const kakaoRef = useRef<{ maps: KakaoMaps; map: KakaoMap } | null>(null)
  const pinsRef = useRef(new Map<number, Pin>())
  const fittedRef = useRef(false)
  const onSelectRef = useRef(onSelect)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 핀 클릭 핸들러는 처음 만들 때 한 번 붙임 → 최신 onSelect 를 ref 로 봄
  useEffect(() => {
    onSelectRef.current = onSelect
  })

  // 지도 만들기 (한 번)
  useEffect(() => {
    let alive = true
    const box = boxRef.current
    const pins = pinsRef.current
    loadKakaoMaps()
      .then((maps) => {
        if (!alive || !box) return
        const map = new maps.Map(box, { center: new maps.LatLng(DEFAULT_CENTER.lat, DEFAULT_CENTER.lng), level: 4 })
        kakaoRef.current = { maps, map }
        setReady(true)
      })
      .catch((e: Error) => {
        if (alive) setError(e.message)
      })
    return () => {
      alive = false
      pins.forEach((pin) => pin.overlay.setMap(null))
      pins.clear()
      kakaoRef.current = null
      fittedRef.current = false
      if (box) box.innerHTML = '' // StrictMode 에서 두 번 만들어도 지도가 겹치지 않게
    }
  }, [])

  // 핀 만들기·옮기기: 처음 보는 로봇은 핀을 만들고, 있던 핀은 위치·색만 바꿈
  useEffect(() => {
    const kakao = kakaoRef.current
    if (!ready || !kakao) return
    const { maps, map } = kakao
    robots.forEach((robot) => {
      const position = new maps.LatLng(Number(robot.lat), Number(robot.lng))
      let pin = pinsRef.current.get(robot.robotId)
      if (!pin) {
        const el = document.createElement('div')
        const robotId = robot.robotId
        el.addEventListener('click', () => onSelectRef.current(robotId))
        const overlay = new maps.CustomOverlay({ position, content: el, yAnchor: 1 })
        overlay.setMap(map)
        pin = { overlay, el }
        pinsRef.current.set(robotId, pin)
      } else {
        pin.overlay.setPosition(position)
      }
      pin.el.className = `robot-pin ${robot.status.toLowerCase()}${robot.robotId === selectedId ? ' selected' : ''}`
      pin.el.textContent = robot.name
    })
    // 처음 한 번만 로봇이 다 보이게 맞춤 (이후엔 관리자가 옮긴 화면을 유지)
    if (!fittedRef.current && robots.length > 0) {
      const bounds = new maps.LatLngBounds()
      robots.forEach((robot) => bounds.extend(new maps.LatLng(Number(robot.lat), Number(robot.lng))))
      map.setBounds(bounds)
      fittedRef.current = true
    }
  }, [robots, selectedId, ready])

  // 목록에서 로봇을 고르면 그 로봇으로 이동 (고른 순간 한 번만, 움직일 때마다 따라가진 않음)
  useEffect(() => {
    const kakao = kakaoRef.current
    const robot = robots.find((r) => r.robotId === selectedId)
    if (!ready || !kakao || !robot) return
    kakao.map.panTo(new kakao.maps.LatLng(Number(robot.lat), Number(robot.lng)))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- robots 를 넣으면 1초마다 따라 움직임
  }, [selectedId, ready])

  if (error) {
    return (
      <div className="admin-map center">
        <p className="muted">{error}</p>
      </div>
    )
  }
  return <div ref={boxRef} className="admin-map" />
}
