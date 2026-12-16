import { useEffect, useState } from 'react'
import { salesApi } from '../../api/sales/salesApi'
import { MOCK_SALES_HOURS, MOCK_SALES_MENUS, mockSalesReport } from '../../mocks/sales'
import { useCurrentStore } from '../store/useCurrentStore'
import type { SalesHour, SalesMenu, SalesReport, SalesUnit } from '../../types/sales'

const MENU_LIMIT = 10

interface SalesReportData {
  report: SalesReport
  menus: SalesMenu[]
  hours: SalesHour[]
}

// 매출 리포트 (DUDU-94). 기간별·메뉴별·시간대별 세 API 를 한꺼번에 부른다. 서버가 꺼져 있으면 목업
// 단위나 기간이 바뀌면 다시 부르고, 먼저 보낸 요청의 응답이 늦게 와도 화면을 덮어쓰지 않는다
export function useSalesReport(unit: SalesUnit, from: string, to: string) {
  const { source, store } = useCurrentStore()
  const [data, setData] = useState<SalesReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (source === 'loading') return
    if (source === 'mock') {
      setData({ report: mockSalesReport(unit, from, to), menus: MOCK_SALES_MENUS, hours: MOCK_SALES_HOURS })
      setLoading(false)
      setError(false)
      return
    }
    let stale = false
    setLoading(true)
    Promise.all([
      salesApi.getReport(store.storeId, unit, from, to),
      salesApi.getMenus(store.storeId, from, to, MENU_LIMIT),
      salesApi.getHours(store.storeId, from, to),
    ])
      .then(([report, menus, hours]) => {
        if (stale) return
        setData({ report, menus, hours })
        setError(false)
      })
      .catch(() => {
        if (!stale) setError(true)
      })
      .finally(() => {
        if (!stale) setLoading(false)
      })
    return () => {
      stale = true
    }
  }, [source, store.storeId, unit, from, to])

  return { data, loading, error }
}
