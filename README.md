# 디쉬패치 업주 웹

업주(점주)용 웹. React 19, TypeScript, Vite. API는 백엔드 `owner-server`(8082)를 호출한다.

## 실행
1. Node 22 이상 설치
2. `npm install`
3. `cp .env.example .env.local` (기본값 그대로 써도 된다)
4. 백엔드 `owner-server` 실행 (backend 저장소 README 참고)
   - 로그인 토큰을 Redis에 저장하므로 `ddip-redis` 컨테이너도 켜져 있어야 한다 (꺼져 있으면 로그인이 500)
   - 입점 신청은 주소를 카카오 API로 좌표로 바꾸므로 백엔드 `.env`에 `KAKAO_REST_API_KEY`가 있어야 한다
5. `npm run dev` → http://localhost:5173

| 명령 | 용도 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 + 배포용 빌드 (`dist/`) |
| `npm run lint` | ESLint 검사 |
| `npm run preview` | 빌드 결과 미리보기 |

## API 호출
- 모든 호출은 `src/api/client.ts`의 `client`(axios)를 쓴다.
- `/api/...` 요청은 vite 프록시가 `OWNER_API_URL`(기본 `http://localhost:8082`)로 넘긴다. 로컬에서 CORS 설정이 필요 없다.

## 로그인 없이 테스트하기
`.env.local`의 `VITE_TEST_USER_ID`, `VITE_TEST_ROLE` 값이 백엔드의 `X-Test-User-Id`, `X-Test-Role` 헤더로 자동으로 붙는다.

## 화면
디자인: Figma `점주 웹` 페이지 (OWN-01 ~ OWN-24)

로그인 뒤 화면은 모두 `components/layout/OwnerLayout.tsx`(상단 바 + 내비 바) 안에 그린다.

| 경로 | 화면 | 디자인 | Jira |
|---|---|---|---|
| `/login` | 로그인 | OWN-01 | |
| `/orders` | 주문판 (신규 팝업, 접수, 거절, 조리, 픽업, 영업 상태, 자동 취소 카운트다운, 조리 시간 추천) | OWN-02 ~ OWN-11, OWN-24 | 51, 67, 68, 43 |
| `/store/apply` | 입점 신청 → 심사 중 | OWN-12 | 49, 17 |
| `/store` | 가게 정보 | OWN-13 | 49, 17, 18 |
| `/store/hours` | 영업시간·브레이크·휴무, 자동 전환 | OWN-14 | 66 |
| `/menus` | 메뉴 목록 (대표·품절·숨김, 한정 수량 모달) | OWN-15, OWN-16 | 50, 15, 27, 64 |
| `/menus/new`, `/menus/:menuId` | 메뉴 등록·수정 + 고객 앱 미리보기 | OWN-16 | 50, 15, 16 |
| `/reviews`, `/reviews/:reviewId` | 리뷰 목록, 답글 작성 | OWN-17, OWN-18 | 55, 29 |
| `/sales`, `/sales/orders` | 오늘 요약, 주문 내역 | OWN-19, OWN-20 | 51, 31 |
| `/inventory`, `/inventory/stocktake`, `/inventory/purchase` | 재고 현황, 실사 보정, 발주 제안 | OWN-21 ~ OWN-23 | 52, 36, 65, 42 |
| `/inventory/orders`, `/inventory/inbounds`, `/inventory/suppliers` | 발주서, 입고 내역, 거래처 | — | 36 |
| `/inventory/recipes` | 메뉴 레시피 | — | 36 |

주문판 상태 탭과 백엔드 `OrderStatus` 매핑은 `src/constants/order.ts`에 있다.

### 목업과 백엔드 연동
- **가게 정보·메뉴·리뷰는 owner-server와 연동한다.** `hooks/store/useCurrentStore.ts`가 `X-Test-User-Id` 점주의 가게(`VITE_TEST_STORE_ID`, 없으면 첫 가게)를 불러오고, 가게 정보(`storeApi`), 메뉴 목록·등록·수정·삭제와 (메뉴 복사는 서버 API가 주석 처리되어 화면에서 뺌) 대표·품절·숨김(`menuApi`), 리뷰 목록과 답글 작성·수정·삭제(`reviewApi`)가 실제 DB를 읽고 쓴다.
- 서버가 꺼져 있거나 점주에게 연결된 가게가 없으면 `src/mocks/` 목업으로 보여 주고, 상단 바 가게 이름 옆에 `목업`이 붙는다.
- 수집 가게는 `owner_id`가 비어 있어서, 로컬 DB에서 테스트 점주에게 가게 하나를 연결해야 실제 데이터가 보인다:
  ```sql
  UPDATE store SET owner_id = 1 WHERE store_id = <가게 id>;  -- owner 테이블에 1번 점주가 있어야 한다
  ```
- 메뉴 한정 수량·카테고리, 포장 할인, 리뷰 사진·주문 정보, 요일별 영업시간은 백엔드 API가 없어 화면에서만 바뀐다.
- **사진은 `ImagePicker`가 고르는 즉시 owner-server에 올리고**(`imageApi`, `POST /api/owner/images`) 받은 주소를 가게 대표 이미지·메뉴 사진에 저장한다. 서버가 꺼져 있으면 브라우저 임시 주소(`blob:`)로 미리보기만 하고 서버에는 보내지 않는다.
- **상단 바 영업중/준비중**은 가게의 실제 영업 상태(OPEN·PREPARING)이고 누르면 서버에 저장한다. 영업시간이 비어 있으면 영업중으로 바꿀 수 없다(서버가 거절, 토스트로 안내).
- **입점 신청**은 `storeApi.apply`로 보내고, 신청 API에 없는 최소 주문 금액·대표 이미지는 만든 뒤 가게 수정으로 저장한다. 서버 카테고리 목록이 비어 있어 업종 카테고리는 아직 고를 수 없다.
- **주문판·오늘 요약·주문 내역은 owner-server와 연동한다** (`orderApi`). 주문판은 진행 중 주문을 5초마다 다시 불러오고(쿠키 인증 전이라 SSE 대신), 접수·거절·조리 완료를 서버에 보낸다. 접수하면 바로 "조리중"이고 조리 시작·픽업·시간 추가 버튼은 서버 API가 생기면 붙인다.
- **재고 현황의 재료 목록·등록·수정·삭제·부족 목록과 추가 항목(커스텀 칸)의 정의·값은 store-server(8084, 매장 관리 시스템)와 연동한다** (`inventoryApi`). vite 프록시가 `/api/owner/saas`를 `STORE_API_URL`(기본 `http://localhost:8084`)로 넘긴다.
  - 가게가 매장 관리에 가입하지 않았으면(`TENANT_NOT_FOUND`) 재고 화면에 "매장 관리 가입하기"가 나온다. 누르면 `POST /api/owner/saas/tenants`로 이 가게 전용 스키마를 만든다.
  - 수량은 서버 기준 정수 g·ml·개다 (1.5kg → 1500g).
  - 재료 수정은 이름·안전 재고만 바뀐다. 삭제는 서버가 "삭제 표시"만 해서, 같은 이름으로 다시 등록할 수 있다.
  - 부족 = 안전 재고 미만 (서버 `low-stock`과 같은 기준). 추가 항목은 재료 표의 칸으로 보이고, 값은 재료 등록·수정 창에서 넣는다(빈칸이면 지움, 형식 검사는 서버). 칸 제목의 ×로 항목을 지우면 값도 함께 지워진다.
  - 실사 보정은 store-server 조정 API로 저장한다(재료마다 실제 수량 + 사유, 차이는 서버 계산, 차이 0도 기록). 오른쪽 재고 원장은 이력 API(재료·종류·기간 필터, 커서 "더 보기")를 쓴다.
  - 거래처(등록·수정·삭제, 재료 연결: 포장·가격·기본 거래처), 입고(직접 입고, 입고 내역·상세), 발주서(초안 작성·수정 → 확정 → 부분 입고 → 입고 완료, 받기 전 취소)는 `purchaseApi`로 연동한다. 입고하면 재고 수량을 다시 받아 온다.
  - 레시피는 `recipeApi`로 연동한다. 메뉴는 owner-server 메뉴의 매장별 복사본(메뉴 관리에서 바꾸면 따라옴, "메뉴 다시 불러오기"로 맞춤)이고, 메뉴마다 재료·사용량을 통째로 저장한다. 주문이 접수되면 서버가 레시피대로 재고를 빼고 원장에 "주문 차감"으로 남긴다. 레시피에 쓰이는 재료는 삭제할 수 없다(409).
  - 로스율 보정 제안·발주 제안(수요 예측)은 store-server API가 아직 없어 목업에서만 보인다. store-server가 꺼져 있으면 목업 재고를 보여 주고, 거래처·발주서·입고 내역 화면은 안내만 나온다.
- **가게 소개·가게 알림**은 가게 정보 저장 때 바뀐 경우만 `PUT /api/owner/stores/{id}/notice`로 보낸다 (소개 500자, 알림 1,000자, 비우면 지움).
- **임시 휴무**(영업시간 화면)는 owner-server와 연동한다 (`GET·POST·DELETE /api/owner/stores/{id}/closures`). 진행 중인 휴무는 "해제", 시작 전 휴무는 "취소"이고, 기간 겹침·최대 30일은 서버가 검사한다.
- 요일별 영업시간, 한정 수량, 발주 제안(자동 발주)은 백엔드가 아직 없다. 타입(`types/*.ts`)에 화면이 기대하는 필드를 적어 두었다.

## 폴더 규칙
백엔드처럼 계층 먼저, 그 안에서 기능 폴더로 나눈다.
기능: `auth`(로그인), `order`(주문판), `store`(가게·영업 상태·영업시간), `menu`, `review`, `sales`(오늘 요약·주문 내역), `inventory`(재고·발주), `image`

```
src/
├── api/        서버 호출 함수            api/order/orderApi.ts
├── hooks/      화면에서 쓰는 훅           hooks/order/useOrderBoard.ts
├── pages/      라우트 하나당 화면 하나     pages/order/OrderBoardPage.tsx
├── components/ 화면 조각                 components/order/OrderDetail.tsx
│   ├── common/   버튼·상태 칩·모달·토스트·토글·알약 등 공통 부품
│   └── layout/   공통 틀(OwnerLayout), 상단 바, 내비 바, 띠 배너, 로그아웃 모달
├── constants/  상태 탭, 거절 사유 등 고정 값
├── mocks/      백엔드 연동 전 목업 데이터
├── types/      요청·응답 타입              types/order.ts, common.ts(백엔드 enum)
├── router/     라우트 목록
├── styles/     전역 CSS (색상 변수 포함)
└── utils/      금액·시간 포맷 등
```
- 타입 이름·enum 값은 백엔드 DTO와 맞춘다 (`types/common.ts`의 `OrderStatus`, `Role`).
- 새 화면은 `pages/기능/`에 만들고 `router/index.tsx`에 등록한다.
- 컴포넌트 이름은 Figma `Components(점주)`의 이름을 따른다 (예: `점주/주문서 상세` → `OrderDetail`).

## 브랜치
`main`에는 PR로만 반영한다. 작업 브랜치 이름은 `feature/번호-설명` 또는 `feature/설명` (예: `feature/33-order-list`, `feature/order-list`).

## 커밋 메시지
`종류: 내용` 형식으로 쓴다. Jira 번호는 붙이지 않거나, 붙일 때는 `DUDU-` 없이 번호만 쓴다.
예: `feat: 주문 목록 화면`, `feat: 주문 목록 화면 (#33)`, `fix: 메뉴 가격 입력 검증`
종류: `feat`(기능), `fix`(수정), `refactor`(구조 개선), `docs`(문서), `test`(테스트), `chore`(설정·빌드)
