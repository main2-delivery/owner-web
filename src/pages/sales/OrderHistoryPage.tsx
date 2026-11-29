import { useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import SegmentTabs from '../../components/common/SegmentTabs'
import FilterChips from '../../components/common/FilterChips'
import StatusChip from '../../components/common/StatusChip'
import { PAYMENT_LABEL, SALES_TABS } from '../../constants/sales'
import { useOrderHistory } from '../../hooks/sales/useOrderHistory'
import { formatDateTime, formatWon } from '../../utils/format'
import type { HistoryPeriod } from '../../types/sales'
import type { OrderStatus } from '../../types/common'

const PAGE_SIZE = 7

// 서버는 상태를 하나씩 거른다 (Sprint 1 은 배달 단계가 없어 픽업완료는 빠짐)
const STATUS_FILTERS: { value: OrderStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: '전체' },
  { value: 'PENDING', label: '신규' },
  { value: 'ACCEPTED', label: '조리중' },
  { value: 'COOKED', label: '조리완료' },
  { value: 'REJECTED', label: '거절' },
  { value: 'CANCELED', label: '취소' },
]

// OWN-20: 주문 내역 (DUDU-31). 기간·상태·페이지를 owner-server 에 쿼리로 넘긴다
export default function OrderHistoryPage() {
  const [period, setPeriod] = useState<HistoryPeriod>('TODAY')
  const [status, setStatus] = useState<OrderStatus | 'ALL'>('ALL')
  const [page, setPage] = useState(0)
  const { result, loading, error } = useOrderHistory(period, status === 'ALL' ? undefined : status, page, PAGE_SIZE)

  const pages = Math.max(1, Math.ceil(result.totalElements / PAGE_SIZE))

  return (
    <div className="page">
      <PageHeader title="주문 내역" description="지난 주문을 기간·상태별로 찾아볼 수 있어요">
        <SegmentTabs items={SALES_TABS} />
      </PageHeader>
      <div className="between">
        <div className="inline">
          <FilterChips<HistoryPeriod>
            value={period}
            onChange={(p) => {
              setPeriod(p)
              setPage(0)
            }}
            options={[
              { value: 'TODAY', label: '오늘' },
              { value: 'YESTERDAY', label: '어제' },
              { value: 'WEEK', label: '최근 7일' },
              { value: 'MONTH', label: '최근 30일' },
            ]}
          />
          <select
            className="input select-chip"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as OrderStatus | 'ALL')
              setPage(0)
            }}
            aria-label="상태"
          >
            {STATUS_FILTERS.map((f) => (
              <option key={f.value} value={f.value}>
                상태: {f.label}
              </option>
            ))}
          </select>
        </div>
        <b className="muted">{result.totalElements}건</b>
      </div>
      <section className="card grow table-card">
        <table className="table">
          <thead>
            <tr>
              <th>주문번호</th>
              <th>시각</th>
              <th>메뉴</th>
              <th className="num">금액</th>
              <th>결제</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {result.orders.map((r) => (
              <tr key={r.orderId}>
                <td>
                  <b>#{r.orderId}</b>
                </td>
                <td className="muted">{formatDateTime(r.orderedAt)}</td>
                <td>{r.menuSummary}</td>
                <td className="num">
                  <b>{formatWon(r.totalPrice)}</b>
                </td>
                <td className="muted">{PAYMENT_LABEL[r.paymentMethod] ?? r.paymentMethod}</td>
                <td>
                  <StatusChip status={r.status} />
                </td>
              </tr>
            ))}
            {result.orders.length === 0 && (
              <tr>
                <td colSpan={6} className="empty-cell">
                  {loading ? '불러오는 중이에요' : error ? '주문 내역을 불러오지 못했어요' : '조건에 맞는 주문이 없어요'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
      <nav className="pagination" aria-label="페이지">
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="이전 페이지">
          ‹
        </button>
        {Array.from({ length: pages }, (_, i) => i).map((p) => (
          <button key={p} type="button" className={p === page ? 'active' : ''} onClick={() => setPage(p)}>
            {p + 1}
          </button>
        ))}
        <button type="button" disabled={!result.hasNext} onClick={() => setPage(page + 1)} aria-label="다음 페이지">
          ›
        </button>
      </nav>
    </div>
  )
}
