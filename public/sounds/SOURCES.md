# 알림 음성 파일 출처

점주 웹 주문 알림(DUDU-96)에서 쓰는 음성 파일입니다. 파일을 바꾸거나 추가하면 이 표도 함께 고쳐 주세요.

| 파일 | 문구 | 쓰는 곳 | 만든 도구 | 만든 날 | 만든 사람 |
|---|---|---|---|---|---|
| `new-order.mp3` | 띱! 주문 왔어요 | 새 주문이 오면, 접수 전까지 20초마다 | 네이버 CLOVA Dubbing | 2026-12-03 | 형진 |
| `order-canceled.mp3` | 주문이 취소되었어요 | 고객이 주문을 취소하면 | 네이버 CLOVA Dubbing | 2026-12-03 | 형진 |
| `robot-arrived.mp3` | 배달로봇이 도착했어요 | 배달 로봇이 가게에 도착하면 (배달 기능 생기면 연결) | 네이버 CLOVA Dubbing | 2026-12-03 | 형진 |

- 이용 조건: CLOVA Dubbing 이용 약관에 따라 저작권 이용 동의를 받아 사용 (팀 프로젝트 시연용)
- 출처 표기: 음성 합성 — NAVER CLOVA Dubbing (https://clovadubbing.naver.com)
- 파일을 못 불러오면 브라우저 내장 음성(`speechSynthesis`)으로 같은 문구를 읽습니다 (`src/utils/orderSound.ts`)
