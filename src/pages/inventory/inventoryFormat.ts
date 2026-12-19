import type { PillTone } from '../../components/common/Pill'
import type { PurchaseOrderStatus } from '../../types/inventory'

// 숫자만 남긴다 (수량·금액 입력칸)
export const digits = (v: string) => v.replace(/\D/g, '')

// "2026-12-13T15:40:00" → "2026.12.13"
export const formatYmd = (value: string | null) => (value ? value.slice(0, 10).replace(/-/g, '.') : '—')

// 발주서 상태 표시
export const PO_STATUS: Record<PurchaseOrderStatus, { tone: PillTone; label: string }> = {
  DRAFT: { tone: 'gray', label: '초안' },
  CONFIRMED: { tone: 'blue', label: '확정' },
  PARTIALLY_RECEIVED: { tone: 'yellow', label: '부분 입고' },
  RECEIVED: { tone: 'green', label: '입고 완료' },
  CANCELLED: { tone: 'red', label: '취소' },
}
