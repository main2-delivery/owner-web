// 멱등 키(Idempotency-Key)용 요청 번호. 모달을 열 때 하나 만들고, 같은 모달에서 다시 보내면 같은 번호를 쓴다
//  → 응답을 못 받아 다시 눌러도 서버가 첫 결과를 돌려줘서 입고·조정이 두 번 반영되지 않음
//  crypto.randomUUID 는 https·localhost 에서만 있어서, 없으면 getRandomValues 로 같은 모양을 만든다
export function newRequestId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = (b[6] & 0x0f) | 0x40
  b[8] = (b[8] & 0x3f) | 0x80
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}

export const idempotencyHeader = (requestId?: string) => (requestId ? { headers: { 'Idempotency-Key': requestId } } : undefined)
