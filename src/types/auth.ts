// 백엔드 owner-server dto/auth 와 필드 이름을 맞춘다

export interface OwnerSignupRequest {
  loginId: string // 영문 소문자·숫자 4~20자
  password: string // 8~64자, 소문자·숫자·특수문자 각 1개 이상, 공백 없음
  phone: string // 01로 시작하는 10~11자리 (하이픈 있어도 됨)
  name: string
}

export interface OwnerLoginRequest {
  loginId: string
  password: string
}

export interface OwnerMe {
  ownerId: number
  loginId: string
  name: string
}
