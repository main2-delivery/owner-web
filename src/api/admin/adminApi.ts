import { client } from '../client'
import type { ApiResponse } from '../../types/common'
import type {
  ActiveDelivery,
  ActivityLogPage,
  ActivityLogQuery,
  Metric,
  AdminRobot,
  DashboardSummary,
  DateRange,
  DispatchMethodStat,
  WeatherStatus,
} from '../../types/admin'

// owner-server 관리자 API (/api/owner/admin, DUDU-53). 관리자가 아니면 서버가 403
// 기간(from, to)이 없으면 서버가 오늘 하루로 봄. 최대 90일
export const adminApi = {
  summary: (range: DateRange) =>
    client.get<ApiResponse<DashboardSummary>>('/owner/admin/dashboard/summary', { params: range }).then((r) => r.data.data),
  robots: () => client.get<ApiResponse<AdminRobot[]>>('/owner/admin/robots').then((r) => r.data.data),
  activeDeliveries: () => client.get<ApiResponse<ActiveDelivery[]>>('/owner/admin/deliveries/active').then((r) => r.data.data),
  dispatchStats: (range: DateRange) =>
    client.get<ApiResponse<DispatchMethodStat[]>>('/owner/admin/dispatch/stats', { params: range }).then((r) => r.data.data),
  activitySummary: (range: DateRange) =>
    client
      .get<ApiResponse<Record<string, number>>>('/owner/admin/activity-logs/summary', { params: range })
      .then((r) => r.data.data),
  activityLogs: (query: ActivityLogQuery) =>
    client.get<ApiResponse<ActivityLogPage>>('/owner/admin/activity-logs', { params: query }).then((r) => r.data.data),
  // 모니터링: 정해 둔 지표 이름만 (PromQL은 서버에), 최근 minutes 분 (5~180)
  metric: (key: string, minutes: number) =>
    client.get<ApiResponse<Metric>>(`/owner/admin/metrics/${key}`, { params: { minutes } }).then((r) => r.data.data),
  // 배차 방식은 배달 서버 설정이라 업주 서버가 대신 호출 (배달 서버 꺼져 있으면 503)
  dispatchStrategy: () => client.get<ApiResponse<string>>('/owner/admin/dispatch/strategy').then((r) => r.data.data),
  changeDispatchStrategy: (method: string) =>
    client.put<ApiResponse<string>>('/owner/admin/dispatch/strategy', null, { params: { method } }).then((r) => r.data.data),
  // 날씨 (DUDU-127): 배차 방식처럼 배달 서버 설정. weather = CLEAR / RAIN / SNOW / STORM (수동) 또는 AUTO (기상청 실황)
  weather: () => client.get<ApiResponse<WeatherStatus>>('/owner/admin/weather').then((r) => r.data.data),
  changeWeather: (weather: string) =>
    client.put<ApiResponse<WeatherStatus>>('/owner/admin/weather', null, { params: { weather } }).then((r) => r.data.data),
}
