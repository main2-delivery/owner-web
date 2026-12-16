import { client } from '../client'
import type { ApiResponse } from '../../types/common'
import type { SalesHour, SalesMenu, SalesReport, SalesUnit } from '../../types/sales'

// owner-server 매출 리포트 (DUDU-94). 기간은 yyyy-MM-dd, 둘 다 포함
export const salesApi = {
  getReport: (storeId: number, unit: SalesUnit, from: string, to: string) =>
    client
      .get<ApiResponse<SalesReport>>(`/owner/stores/${storeId}/sales`, { params: { unit, from, to } })
      .then((r) => r.data.data),
  getMenus: (storeId: number, from: string, to: string, limit: number) =>
    client
      .get<ApiResponse<SalesMenu[]>>(`/owner/stores/${storeId}/sales/menus`, { params: { from, to, limit } })
      .then((r) => r.data.data),
  getHours: (storeId: number, from: string, to: string) =>
    client
      .get<ApiResponse<SalesHour[]>>(`/owner/stores/${storeId}/sales/hours`, { params: { from, to } })
      .then((r) => r.data.data),
}
