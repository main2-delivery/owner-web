import { createMockStore } from './mockStore'

// 주문 알림 음성 (DUDU-96). 파일은 public/sounds (출처: public/sounds/SOURCES.md)
export type SoundName = 'new-order' | 'order-canceled' | 'robot-arrived'

// 파일을 못 불러오면 브라우저 내장 음성(speechSynthesis)으로 같은 문구를 읽는다
const TEXT: Record<SoundName, string> = {
  'new-order': '띱! 주문 왔어요',
  'order-canceled': '주문이 취소되었어요',
  'robot-arrived': '배달로봇이 도착했어요',
}

// 소리 설정: 켜기·볼륨(0~100). 이 브라우저에만 저장 (localStorage). 못 읽거나 못 써도 기본값으로 동작
export interface AlertSettings {
  enabled: boolean
  volume: number
}
const KEY = 'ddip.orderAlert'
const DEFAULT: AlertSettings = { enabled: true, volume: 80 }

function load(): AlertSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<AlertSettings> | null
    if (!saved) return DEFAULT
    const volume = Number(saved.volume)
    return {
      enabled: saved.enabled !== false,
      volume: Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : DEFAULT.volume,
    }
  } catch {
    return DEFAULT
  }
}

export const alertSettings = createMockStore<AlertSettings>(load())
alertSettings.subscribe(() => {
  try {
    localStorage.setItem(KEY, JSON.stringify(alertSettings.get()))
  } catch {
    // 저장이 막힌 환경(사생활 모드 등)에서는 이번 접속 동안만 유지
  }
})

// 브라우저 자동 재생 정책 때문에 소리가 막혔는지. true 면 "알림 켜기" 띠를 다시 보여 준다
export const soundBlocked = createMockStore(false)

const cache = new Map<SoundName, HTMLAudioElement>()
const broken = new Set<SoundName>() // 파일을 못 불러온 음성 → 내장 음성으로

function audio(name: SoundName) {
  let a = cache.get(name)
  if (!a) {
    a = new Audio(`/sounds/${name}.mp3`)
    a.preload = 'auto'
    a.addEventListener('error', () => broken.add(name))
    cache.set(name, a)
  }
  return a
}

function speak(name: SoundName, volume: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const u = new SpeechSynthesisUtterance(TEXT[name])
  u.lang = 'ko-KR'
  u.volume = volume / 100
  window.speechSynthesis.speak(u)
}

// 음성 재생. 꺼져 있으면 아무것도 안 함. 자동 재생이 막히면 soundBlocked 로 알린다
export async function playSound(name: SoundName) {
  const { enabled, volume } = alertSettings.get()
  if (!enabled || volume === 0) return
  if (broken.has(name)) return speak(name, volume)
  const a = audio(name)
  a.volume = volume / 100
  a.currentTime = 0
  try {
    await a.play()
    soundBlocked.set(false)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'NotAllowedError') soundBlocked.set(true)
    else speak(name, volume)
  }
}

// 사용자가 한 번 누른 순간 소리 잠금을 푼다 (무음으로 한 번 재생). 이후 이 페이지에서는 자동 재생 가능
export async function unlockSound() {
  ;(['new-order', 'order-canceled', 'robot-arrived'] as const).forEach(audio) // 미리 불러오기
  const a = audio('new-order')
  a.muted = true
  try {
    await a.play()
    a.pause()
    a.currentTime = 0
    soundBlocked.set(false)
  } catch {
    // 그래도 막히면 다음 클릭 때 다시
  } finally {
    a.muted = false
  }
}
