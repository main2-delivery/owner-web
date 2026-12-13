// owner-server /api/owner/auth 응답·요청 모양 (DUDU-13, 32, 74)

export interface OwnerMe {
  ownerId: number
  loginId: string
  name: string
}

export interface OwnerSignupRequest {
  loginId: string // 영문 소문자·숫자 4~20자
  password: string // 8~64자, 소문자·숫자·특수문자 각각 하나 이상
  phone: string // 숫자만 또는 010-1234-5678 (서버가 숫자만 남김)
  name: string
}

export interface OwnerLoginRequest {
  loginId: string
  password: string
}
