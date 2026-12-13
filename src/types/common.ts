// 백엔드 core-domain 의 enum 과 값을 맞춘다

export type Role = 'CUSTOMER' | 'OWNER' | 'ADMIN'

export type OrderStatus =
  | 'PENDING' // 접수 대기
  | 'ACCEPTED' // 접수
  | 'COOKING' // 조리 중
  | 'COOKED' // 조리 완료
  | 'DELIVERING' // 배달 중
  | 'DELIVERED' // 배달 완료
  | 'REJECTED' // 점주 거절
  | 'CANCELED' // 고객 취소

// 백엔드 공통 응답 { success, data, error }
export interface ApiResponse<T> {
  success: boolean
  data: T
  error: {
    code: string
    message: string
    fieldErrors?: { field: string; reason: string }[] // 입력값 검사 실패(COMMON_INVALID_INPUT) 때 칸별 이유
  } | null
}
