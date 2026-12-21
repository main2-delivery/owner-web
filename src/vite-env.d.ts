/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_TEST_USER_ID?: string
  readonly VITE_TEST_ROLE?: string
  readonly VITE_KAKAO_MAP_KEY?: string // 카카오맵 JS 키 (관리자 관제, DUDU-53). .env 에만, 커밋 금지
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
