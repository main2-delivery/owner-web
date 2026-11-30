# 디쉬패치 업주 웹

업주(점주)용 웹. React 19, TypeScript, Vite. API는 백엔드 `owner-server`(8082)를 호출한다.

## 실행
1. Node 22 이상 설치
2. `npm install`
3. `cp .env.example .env.local` (기본값 그대로 써도 된다)
4. 백엔드 `owner-server` 실행 (backend 저장소 README 참고). 로그인 토큰을 Redis에 저장하므로 `ddip-redis` 컨테이너도 켜져 있어야 한다
5. `npm run dev` → http://localhost:5173 → 회원가입 후 로그인

| 명령 | 용도 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 + 배포용 빌드 (`dist/`) |
| `npm run lint` | ESLint 검사 |
| `npm run preview` | 빌드 결과 미리보기 |

## API 호출
- 모든 호출은 `src/api/client.ts`의 `client`(axios)를 쓴다.
- `/api/...` 요청은 vite 프록시가 `OWNER_API_URL`(기본 `http://localhost:8082`)로 넘긴다. 로컬에서 CORS 설정이 필요 없다.

## 로그인
백엔드 `docs/auth.md` 기준. 토큰은 HttpOnly 쿠키(`access_token` 30분, `refresh_token` 7일)라 JS에서 읽거나 저장하지 않는다.
- `hooks/auth/useAuth.ts`: 앱을 열 때 `GET /api/owner/auth/me`로 로그인 여부를 확인하고, 로그인·로그아웃을 처리한다.
- `components/layout/RequireAuth.tsx`: 로그인 안 했으면 `/login`으로 보내고, 로그인 뒤 원래 주소로 돌아온다.
- `api/client.ts`: 401이 오면 `POST /api/owner/auth/refresh`로 한 번 재발급하고 원래 요청을 다시 보낸다. 재발급도 실패하면 로그인 화면으로 간다.
  - 액세스 쿠키 수명이 토큰 수명과 같아서 만료되면 브라우저가 쿠키를 먼저 지운다. 그래서 서버는 `AUTH_TOKEN_EXPIRED`가 아니라 `COMMON_UNAUTHORIZED`를 주므로, 코드와 상관없이 첫 401은 재발급을 시도한다.
- 회원가입(`/signup`)을 마치면 로그인 화면으로 가고 아이디가 채워져 있다.
- 백엔드 개발용 헤더(`X-Test-User-Id`)는 더 이상 쓰지 않는다.

## 화면
디자인: Figma `점주 웹` 페이지 (OWN-01 ~ OWN-24)

로그인 뒤 화면은 모두 `components/layout/OwnerLayout.tsx`(상단 바 + 내비 바) 안에 그린다.

| 경로 | 화면 | 디자인 | Jira |
|---|---|---|---|
| `/login` | 로그인 | OWN-01 | 13, 32 |
| `/signup` | 회원가입 | | 13 |
| `/orders` | 주문판 (신규 팝업, 접수, 거절, 조리, 픽업, 영업 상태, 자동 취소 카운트다운, 조리 시간 추천) | OWN-02 ~ OWN-11, OWN-24 | 51, 67, 68, 43 |
| `/store/apply` | 입점 신청 (가게가 없으면 로그인 뒤 여기로 온다) | OWN-12 | 49, 17 |
| `/store` | 가게 정보 | OWN-13 | 49, 17, 18 |
| `/store/hours` | 영업시간·브레이크·휴무, 자동 전환 | OWN-14 | 66 |
| `/menus` | 메뉴 목록 (대표·품절·숨김, 한정 수량 모달) | OWN-15, OWN-16 | 50, 15, 27, 64 |
| `/menus/new`, `/menus/:menuId` | 메뉴 등록·수정 + 고객 앱 미리보기 | OWN-16 | 50, 15, 16 |
| `/reviews`, `/reviews/:reviewId` | 리뷰 목록, 답글 작성 | OWN-17, OWN-18 | 55, 29 |
| `/sales`, `/sales/orders` | 오늘 요약, 주문 내역 | OWN-19, OWN-20 | 51, 31 |
| `/inventory`, `/inventory/stocktake`, `/inventory/purchase` | 재고 현황, 실사 보정, 발주 제안 | OWN-21 ~ OWN-23 | 52, 36, 65, 42 |

주문판 상태 탭과 백엔드 `OrderStatus` 매핑은 `src/constants/order.ts`에 있다.

### 백엔드 연동 현황
- **연동함**: 로그인·회원가입·로그아웃, 가게 정보(대표 사진, 전화번호, 최소 주문 금액, 배달팁, 여는·닫는 시간), 영업 상태(상단 바 칩: 영업중 ↔ 영업종료), 입점 신청, 이미지 업로드, 메뉴 목록·등록·수정·삭제·복사와 대표·품절·숨김, 리뷰 목록과 답글 작성·수정·삭제.
- 서버가 꺼져 있으면 목업으로 대신 보여 주지 않고 오류 안내를 띄운다.
- `hooks/store/useCurrentStore.ts`가 로그인한 업주의 첫 가게를 불러온다. 가게가 없으면 입점 신청 화면으로 보낸다 (가게 고르기는 아직 없음).
- 사진은 고르자마자 `POST /api/owner/images`로 올리고, 받은 주소를 각 화면의 저장 버튼에서 가게 `logoUrl`·메뉴 `imageUrl`로 저장한다.
- 영업을 시작하려면 가게 정보에 여는·닫는 시간이 있어야 한다 (서버 규칙).
- 입점 신청은 주소를 카카오 API로 좌표로 바꾸므로, 백엔드 `.env`에 `KAKAO_REST_API_KEY`가 있어야 한다.
- 수집 가게는 `owner_id`가 비어 있다. 실제 가게 데이터로 보려면 로컬 DB에서 가입한 업주에게 가게를 연결한다:
  ```sql
  UPDATE store SET owner_id = (SELECT owner_id FROM owner WHERE login_id = '<내 아이디>') WHERE store_id = <가게 id>;
  ```
- **아직 목업**: 주문판·오늘 요약·주문 내역(주문 API는 백엔드에 생겼고 다음 단계에 연동), 요일별 영업시간·휴무일, 메뉴 한정 수량·카테고리, 가게 소개·포장 할인, 리뷰 사진·주문 정보, 재고·발주. 타입(`types/*.ts`)에 화면이 기대하는 필드를 적어 두었다.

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
