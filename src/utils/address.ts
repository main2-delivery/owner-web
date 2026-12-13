// 가게 주소는 DB 칸이 하나(store.address)라서 상세 주소(층·호수)를 도로명 주소 뒤에 이어 붙여 저장한다
// 예) "경기도 안양시 동안구 평촌대로 223" + "2층" → "경기도 안양시 동안구 평촌대로 223 2층" (카카오 좌표 변환도 이 형식으로 됨)
export const joinAddress = (road: string, detail: string) => [road.trim(), detail.trim()].filter(Boolean).join(' ')

// 저장된 주소를 화면의 두 칸(도로명 주소 / 상세 주소)으로 나눈다
// 건물번호(숫자 또는 숫자-숫자) 바로 뒤 공백 다음부터를 상세 주소로 본다
//   "경기 군포시 오금로 16 322동 1005호"          → "경기 군포시 오금로 16" / "322동 1005호"
//   "경기도 안양시 동안구 인덕원로24번길 41-15 1층" → "… 인덕원로24번길 41-15" / "1층"   ("24번길"처럼 숫자 뒤가 공백이 아니면 건너뜀)
//   "경기도 안양시 동안구 평촌대로 223"            → 그대로 / ""
const BUILDING_NO_THEN_DETAIL = /^(.*?\d+(?:-\d+)?)\s+(.+)$/

export const splitAddress = (address: string) => {
  const m = address.trim().match(BUILDING_NO_THEN_DETAIL)
  return m ? { road: m[1], detail: m[2] } : { road: address.trim(), detail: '' }
}
