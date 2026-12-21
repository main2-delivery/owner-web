import axios, { type AxiosError, type InternalAxiosRequestConfig } from "axios";
import type { ApiResponse } from "../types/common";

// 모든 API 호출은 이 인스턴스를 쓴다. /api 는 vite 프록시가 owner-server로 넘긴다
// 로그인 상태는 HttpOnly 쿠키라 화면 코드는 토큰을 보지 않는다 (withCredentials: 쿠키를 같이 보냄)
export const client = axios.create({
  baseURL: "/api",
  timeout: 10_000,
  withCredentials: true,
});

// 로그인이 풀렸을 때 할 일 (useAuth 가 등록: 로그인 화면으로 보냄)
let onUnauthorized: () => void = () => {};
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler;
}

// 동시에 여러 요청이 만료돼도 재발급은 한 번만 하도록 진행 중인 재발급을 같이 기다린다
let refreshing: Promise<void> | null = null;
function refreshOnce() {
  if (!refreshing) {
    refreshing = client
      .post("/owner/auth/refresh")
      .then(() => undefined)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

// 재발급하면 안 되는 주소: 로그인 실패나 재발급 실패에서 또 재발급하면 무한 루프가 된다
// /me 는 여기 없음 → 다른 API처럼 401 이면 재발급 후 다시 보낸다
const NO_RETRY = [
  "/owner/auth/login",
  "/owner/auth/signup",
  "/owner/auth/refresh",
  "/owner/auth/logout",
];
type RetryConfig = InternalAxiosRequestConfig & { _retried?: boolean };

// 401 처리: 처음 받은 401 은 코드와 상관없이 재발급 후 원래 요청을 한 번 더 보낸다. 재발급도 실패하면 로그인 화면으로
// AUTH_TOKEN_EXPIRED 만 보면 안 되는 이유: access_token 쿠키 Max-Age 가 토큰 수명(30분)과 같아서, 만료되면 브라우저가
// 쿠키를 먼저 지운다. 그러면 서버는 토큰이 없다고 보고 COMMON_UNAUTHORIZED 를 준다 (실제로 EXPIRED 는 거의 오지 않음)
client.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiResponse<unknown>>) => {
    const config = error.config as RetryConfig | undefined;
    const status = error.response?.status;
    const isAuthCall = NO_RETRY.some((path) => config?.url?.startsWith(path) ?? false)

    if (status !== 401 || !config || isAuthCall) return Promise.reject(error);

    if (!config._retried) {
      config._retried = true;
      try {
        await refreshOnce();
        return client(config);
      } catch {
        onUnauthorized();
        return Promise.reject(error);
      }
    }
    onUnauthorized();
    return Promise.reject(error);
  },
);
