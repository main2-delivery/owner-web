import type { OrderStatus } from '../types/common'

// 화면의 상태 탭과 백엔드 OrderStatus 매핑
// 접수하면 ACCEPTED = "조리중" (조리 시작 버튼 없음, COOKING 은 쓰지 않음 — 2026-11-29 팀장 결정)
export type OrderTab = 'NEW' | 'COOKING' | 'COOKED' | 'DONE' | 'REJECTED'

export const ORDER_TABS: { key: OrderTab; label: string; statuses: OrderStatus[] }[] = [
  { key: 'NEW', label: '신규', statuses: ['PENDING'] },
  { key: 'COOKING', label: '조리중', statuses: ['ACCEPTED', 'COOKING'] },
  { key: 'COOKED', label: '조리완료', statuses: ['COOKED'] },
  { key: 'DONE', label: '완료', statuses: ['DELIVERING', 'DELIVERED'] },
  { key: 'REJECTED', label: '거절', statuses: ['REJECTED', 'CANCELED'] },
]

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: '신규',
  ACCEPTED: '조리중',
  COOKING: '조리중',
  COOKED: '조리완료',
  DELIVERING: '픽업완료',
  DELIVERED: '픽업완료',
  REJECTED: '거절',
  CANCELED: '취소',
}

// 접수 때 고르는 조리 예상 시간 슬라이더 (DUDU-86). 서버·DB는 5~120분까지 받으므로 범위를 넓힐 때 여기만 바꾸면 됨
export const COOK_MINUTES = { min: 15, max: 60, step: 5, default: 20 }

// 아무 값이나 슬라이더 범위·단위에 맞춘다 (추천 시간 등). 단위는 올림 (13분 → 15분, 22분 → 25분)
export const toCookMinutesStep = (minutes: number) =>
  Math.min(COOK_MINUTES.max, Math.max(COOK_MINUTES.min, Math.ceil(minutes / COOK_MINUTES.step) * COOK_MINUTES.step))

export const REJECT_REASONS = ['재료 소진', '영업 종료', '배달 불가 지역', '기타 (직접 입력)']

// 신규 주문이 이 시간(분) 넘게 접수되지 않으면 접수 지연 띠 배너를 띄운다
export const ACCEPT_DELAY_MINUTES = 5

// 신규 주문이 이 시간(분) 넘게 접수되지 않으면 자동 취소·환불된다 (DUDU-67)
export const AUTO_CANCEL_MINUTES = 10
export const AUTO_CANCEL_REASON = '접수 대기 시간 초과 (자동 취소)'

// 주문 몰림 보호: 1분에 받는 신규 주문 수 (토큰 버킷, DUDU-43). 신규 주문이 이만큼 쌓이면 안내를 띄운다
export const ORDERS_PER_MINUTE_LIMIT = 4
export const BUSY_PENDING_COUNT = 2
