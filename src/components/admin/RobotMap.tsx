import { useEffect, useRef, useState } from 'react'
import {
  loadKakaoMaps,
  type KakaoLatLng,
  type KakaoMap,
  type KakaoMaps,
  type KakaoOverlay,
  type KakaoPolyline,
} from '../../utils/kakaoMap'
import { robotColor } from '../../constants/admin'
import type { ControlRobot } from '../../hooks/admin/useRobotControl'
import type { ActiveDelivery } from '../../types/admin'

const DEFAULT_CENTER = { lat: 37.3845, lng: 126.935 } // 시연 장소 명학역 (로봇이 아직 없을 때만)

interface Pin {
  overlay: KakaoOverlay
  el: HTMLDivElement
}

// 배달 하나에 그리는 것: 가게 핀, 집 핀, 지금 단계의 남은 길(점선), 가게로 가는 중이면 가게→집 다음 길(흐린 점선)
interface DeliveryShapes {
  store: Pin
  home: Pin
  route: KakaoPolyline
  next: KakaoPolyline
}

interface Props {
  robots: ControlRobot[]
  deliveries: ActiveDelivery[]
  trails: Map<number, [number, number][]>
  selectedId: number | null
  onSelect: (robotId: number) => void
}

function placePin(maps: KakaoMaps, map: KakaoMap, position: KakaoLatLng, className: string): Pin {
  const el = document.createElement('div')
  el.className = className
  const overlay = new maps.CustomOverlay({ position, content: el, yAnchor: 1 })
  overlay.setMap(map)
  return { overlay, el }
}

// 관제 지도 (카카오맵). 로봇 이름표 핀(색 = 상태, 배달 중이면 로봇 색) + 배달마다 가게·집·길
// 위치가 1초마다 바뀌어도 지도를 다시 그리지 않고 핀 위치·선 경로만 바꿈 (React 가 아니라 카카오 오버레이를 직접 다룸)
export default function RobotMap({ robots, deliveries, trails, selectedId, onSelect }: Props) {
  const boxRef = useRef<HTMLDivElement>(null)
  const kakaoRef = useRef<{ maps: KakaoMaps; map: KakaoMap } | null>(null)
  const pinsRef = useRef(new Map<number, Pin>())
  const shapesRef = useRef(new Map<number, DeliveryShapes>()) // 배달 id → 그린 것들
  const trailLinesRef = useRef(new Map<number, KakaoPolyline>()) // 로봇 id → 지나온 길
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
    const shapes = shapesRef.current
    const trailLines = trailLinesRef.current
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
      shapes.forEach((s) => {
        s.store.overlay.setMap(null)
        s.home.overlay.setMap(null)
        s.route.setMap(null)
        s.next.setMap(null)
      })
      shapes.clear()
      trailLines.forEach((line) => line.setMap(null))
      trailLines.clear()
      kakaoRef.current = null
      fittedRef.current = false
      if (box) box.innerHTML = '' // StrictMode 에서 두 번 만들어도 지도가 겹치지 않게
    }
  }, [])

  // 로봇 핀 만들기·옮기기: 처음 보는 로봇은 핀을 만들고, 있던 핀은 위치·색만 바꿈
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
      pin.el.style.background = robot.status === 'DELIVERING' ? robotColor(robot.robotId) : '' // 배달 중이면 로봇 색 (가게·집·선과 같은 색)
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

  // 배달마다 가게·집 핀 + 길: 새 배달은 만들고, 있던 배달은 길만 바꾸고, 끝난 배달은 지움
  useEffect(() => {
    const kakao = kakaoRef.current
    if (!ready || !kakao) return
    const { maps, map } = kakao
    const toLatLng = (point: [number, number]) => new maps.LatLng(point[0], point[1])
    const activeIds = new Set<number>()

    deliveries.forEach((d) => {
      if (d.robotId == null) return // 배차 대기: 아직 로봇이 없어 그리지 않음
      activeIds.add(d.deliveryId)
      const color = robotColor(d.robotId)
      const store = new maps.LatLng(Number(d.pickupLat), Number(d.pickupLng))
      const home = new maps.LatLng(Number(d.dropoffLat), Number(d.dropoffLng))
      let shapes = shapesRef.current.get(d.deliveryId)
      if (!shapes) {
        const storePin = placePin(maps, map, store, 'place-pin')
        storePin.el.textContent = `🏪 ${d.robotName ?? ''}`
        storePin.el.title = d.storeName
        storePin.el.style.borderColor = color
        const homePin = placePin(maps, map, home, 'place-pin')
        homePin.el.textContent = `🏠 ${d.robotName ?? ''}`
        homePin.el.style.borderColor = color
        shapes = {
          store: storePin,
          home: homePin,
          route: new maps.Polyline({ path: [], strokeWeight: 4, strokeColor: color, strokeOpacity: 0.9, strokeStyle: 'shortdash' }),
          next: new maps.Polyline({ path: [], strokeWeight: 3, strokeColor: color, strokeOpacity: 0.35, strokeStyle: 'shortdash' }),
        }
        shapes.route.setMap(map)
        shapes.next.setMap(map)
        shapesRef.current.set(d.deliveryId, shapes)
      }
      // 지금 단계의 남은 길: 저장된 경로가 있으면 그 길, 없으면 목적지까지 직선
      const target = d.status === 'ASSIGNED' ? store : home
      const robot = robots.find((r) => r.robotId === d.robotId)
      const from = robot ? new maps.LatLng(Number(robot.lat), Number(robot.lng)) : target
      shapes.route.setPath(d.route && d.route.length >= 2 ? d.route.map((p) => toLatLng(p)) : [from, target])
      // 가게로 가는 중이면 그다음 길(가게 → 집)을 흐리게. 고객에게 가는 중이면 없음
      shapes.next.setPath(d.status === 'ASSIGNED' ? [store, home] : [])
    })

    shapesRef.current.forEach((s, deliveryId) => {
      if (activeIds.has(deliveryId)) return
      s.store.overlay.setMap(null)
      s.home.overlay.setMap(null)
      s.route.setMap(null)
      s.next.setMap(null)
      shapesRef.current.delete(deliveryId)
    })
  }, [deliveries, robots, ready])

  // 지나온 길 (로봇마다 실선). 위치가 올 때마다(robots 가 바뀔 때) 경로만 갱신
  useEffect(() => {
    const kakao = kakaoRef.current
    if (!ready || !kakao) return
    const { maps, map } = kakao
    trails.forEach((points, robotId) => {
      let line = trailLinesRef.current.get(robotId)
      if (!line) {
        line = new maps.Polyline({ path: [], strokeWeight: 5, strokeColor: robotColor(robotId), strokeOpacity: 0.8, strokeStyle: 'solid' })
        line.setMap(map)
        trailLinesRef.current.set(robotId, line)
      }
      line.setPath(points.map((p) => new maps.LatLng(p[0], p[1])))
    })
    trailLinesRef.current.forEach((line, robotId) => {
      if (trails.has(robotId)) return
      line.setMap(null)
      trailLinesRef.current.delete(robotId)
    })
  }, [robots, trails, ready])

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
