import axios from 'axios'
import type { ApiResponse } from '../types/common'

// 서버(OwnerSignupRequest)와 같은 규칙. 화면에서 먼저 알려 주고, 최종 검사는 서버가 한다
export const LOGIN_ID_RULE = /^[a-z0-9]{4,20}$/
export const PASSWORD_RULE = /^(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,64}$/
export const PHONE_RULE = /^01\d{8,9}$/

export const onlyDigits = (value: string) => value.replace(/[^0-9]/g, '')

// 010-1234-5678 모양으로 보여 주기 (저장은 서버가 숫자만 남김)
export function formatPhone(value: string) {
  const d = onlyDigits(value).slice(0, 11)
  if (d.length < 4) return d
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`
  return `${d.slice(0, 3)}-${d.slice(3, d.length - 4)}-${d.slice(d.length - 4)}`
}

// 서버 에러를 칸별 문구로 바꾼다. 어느 칸인지 모르면 _form 에 담는다
export function serverFieldErrors(e: unknown): Record<string, string> {
  if (!axios.isAxiosError<ApiResponse<unknown>>(e)) return { _form: '잠시 후 다시 시도해 주세요' }
  if (!e.response) return { _form: '서버에 연결할 수 없어요. owner-server 가 켜져 있는지 확인해 주세요' }
  const error = e.response.data?.error
  if (!error) return { _form: '잠시 후 다시 시도해 주세요' }
  if (error.code === 'AUTH_LOGIN_ID_DUPLICATED') return { loginId: error.message }
  if (error.code === 'AUTH_PHONE_DUPLICATED' || error.code === 'AUTH_PHONE_INVALID') return { phone: error.message }
  if (error.fieldErrors?.length) {
    const result: Record<string, string> = {}
    for (const f of error.fieldErrors) result[f.field] = f.reason
    return result
  }
  return { _form: error.message }
}
