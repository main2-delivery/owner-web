import type { CookRecommend, Order } from '../types/order'
import { toCookMinutesStep } from '../constants/order'

// 조리 시간 추천 (DUDU-68). 서버 예측 API 전까지 화면에서 같은 규칙으로 계산한다
// 메뉴 종류당 + 밀린 주문(접수·조리 중) + 피크 시간대 보정 → 슬라이더 범위(15~60분)·5분 단위로 올림
const BASE_MINUTES = 8
const PER_MENU_MINUTES = 2
const PER_QUEUED_ORDER_MINUTES = 4
const PEAK_EXTRA_MINUTES = 3
const PEAK_HOURS = [11, 12, 13, 17, 18, 19]

// 서버 추천(DUDU-118)이 있으면 그 값, 없으면 아래 화면 규칙
const SOURCE_LABEL: Record<CookRecommend['source'], string> = { MODEL: 'AI 예측', STATS: '가게 최근 주문 기준', NONE: '' }
const DECISION_NOTE: Partial<Record<CookRecommend['decision'], string>> = {
  REVIEW: '예측 60분 초과 · 직접 확인',
  RESTRICTED: '주문 폭주 · 자동 거절 대상',
}

export function cookRecommendation(order: Order, queuedOrders: number, now = new Date()) {
  const r = order.recommend
  if (!r) return recommendCookMinutes(order, queuedOrders, now)
  const note = DECISION_NOTE[r.decision]
  return { minutes: r.minutes, reason: [SOURCE_LABEL[r.source], note].filter(Boolean).join(' · ') }
}

export function recommendCookMinutes(order: Order, queuedOrders: number, now = new Date()) {
  const menuMinutes = BASE_MINUTES + PER_MENU_MINUTES * order.items.length
  const peak = PEAK_HOURS.includes(now.getHours())
  const raw = menuMinutes + queuedOrders * PER_QUEUED_ORDER_MINUTES + (peak ? PEAK_EXTRA_MINUTES : 0)
  const minutes = toCookMinutesStep(raw)

  const reasons = [`${order.items.map((i) => i.name).join('·')} 조리 ${menuMinutes}분`]
  if (queuedOrders > 0) reasons.push(`앞선 주문 ${queuedOrders}건`)
  if (peak) reasons.push('피크 시간대 보정')
  return { minutes, reason: reasons.join(' + ') }
}
