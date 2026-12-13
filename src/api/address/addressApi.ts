import { client } from '../client'
import type { ApiResponse } from '../../types/common'

// 주소 검색 결과 한 건 (owner-server AddressSearchResponseDto, 고객 서버와 같은 칸 이름)
export interface AddressCandidate {
  roadAddress: string // 도로명 주소 (도로명이 없는 곳은 지번 주소)
  buildingName: string // 없으면 빈 문자열
  zipCode: string
  jibun: string
  lat: number
  lng: number
}

// owner-server OwnerAddressController (GET /api/owner/addresses/search). 카카오 주소·장소 검색 후보
export const addressApi = {
  search: (keyword: string) =>
    client
      .get<ApiResponse<AddressCandidate[]>>('/owner/addresses/search', { params: { keyword } })
      .then((r) => r.data.data),
}
