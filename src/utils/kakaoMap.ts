// 카카오맵 JS SDK 불러오기 (관리자 관제, DUDU-53)
// 키는 .env 의 VITE_KAKAO_MAP_KEY (커밋 금지). 카카오 개발자 콘솔 → 플랫폼 → Web 에 화면 주소(localhost:5173, 배포 도메인) 등록 필요
// autoload=false 로 스크립트를 넣고 kakao.maps.load 로 준비를 기다림. 여러 번 불러도 스크립트는 한 번만 넣음
// 라이브러리(react-kakao-maps-sdk) 대신 직접 쓰는 이유: 쓰는 기능이 지도·커스텀 오버레이 둘뿐이라

export interface KakaoLatLng {
  getLat(): number
  getLng(): number
}
export interface KakaoLatLngBounds {
  extend(position: KakaoLatLng): void
}
export interface KakaoMap {
  setBounds(bounds: KakaoLatLngBounds): void
  panTo(position: KakaoLatLng): void
}
export interface KakaoOverlay {
  setMap(map: KakaoMap | null): void
  setPosition(position: KakaoLatLng): void
}
export interface KakaoPolyline {
  setMap(map: KakaoMap | null): void
  setPath(path: KakaoLatLng[]): void
}
export interface KakaoPolylineOptions {
  path: KakaoLatLng[]
  strokeWeight: number
  strokeColor: string
  strokeOpacity: number
  strokeStyle: 'solid' | 'shortdash' | 'dash'
}
// 우리가 쓰는 것만 적은 타입 (SDK 전체 타입은 없음)
export interface KakaoMaps {
  LatLng: new (lat: number, lng: number) => KakaoLatLng
  LatLngBounds: new () => KakaoLatLngBounds
  Map: new (container: HTMLElement, options: { center: KakaoLatLng; level: number }) => KakaoMap
  CustomOverlay: new (options: { position: KakaoLatLng; content: HTMLElement; yAnchor?: number }) => KakaoOverlay
  Polyline: new (options: KakaoPolylineOptions) => KakaoPolyline
  load(callback: () => void): void
}

declare global {
  interface Window {
    kakao?: { maps: KakaoMaps }
  }
}

let loading: Promise<KakaoMaps> | null = null

export function loadKakaoMaps(): Promise<KakaoMaps> {
  if (loading) return loading
  const promise = new Promise<KakaoMaps>((resolve, reject) => {
    const key = import.meta.env.VITE_KAKAO_MAP_KEY
    if (!key) {
      reject(new Error('카카오맵 키가 없어요. owner-web .env 에 VITE_KAKAO_MAP_KEY 를 넣고 다시 켜 주세요'))
      return
    }
    const script = document.createElement('script')
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${key}&autoload=false`
    script.async = true
    script.onload = () => {
      const maps = window.kakao?.maps
      if (!maps) {
        reject(new Error('카카오맵을 불러오지 못했어요'))
        return
      }
      maps.load(() => resolve(maps))
    }
    script.onerror = () => reject(new Error('카카오맵을 불러오지 못했어요. 키와 콘솔의 Web 도메인 등록을 확인해 주세요'))
    document.head.appendChild(script)
  })
  // 실패하면 다음 화면 진입 때 다시 시도하게 비워 둠
  promise.catch(() => {
    loading = null
  })
  loading = promise
  return promise
}
