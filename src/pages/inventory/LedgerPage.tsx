import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import SegmentTabs from '../../components/common/SegmentTabs'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import StatusChip from '../../components/common/StatusChip'
import { INVENTORY_TABS } from '../../constants/sales'
import { useInventory } from '../../hooks/inventory/useInventory'
import { useLedger } from '../../hooks/inventory/useLedger'
import { orderApi, type OwnerOrderResponse } from '../../api/order/orderApi'
import { formatDateTime, formatQty, formatWon } from '../../utils/format'
import { apiErrorMessage } from '../../utils/apiError'
import { ServerOnlyNotice } from './shared'
import type { LedgerFilter, LedgerItem, LedgerType } from '../../types/inventory'

const LEDGER_TYPES: { value: LedgerType; label: string }[] = [
  { value: 'INITIAL', label: '최초등록' },
  { value: 'ADJUST', label: '조정' },
  { value: 'INBOUND', label: '입고' },
  { value: 'DEDUCT', label: '주문 차감' },
  { value: 'RESTORE', label: '주문 취소 복원' },
]

const signed = (delta: number, unit: string) => (delta === 0 ? `±0${unit}` : `${delta > 0 ? '+' : '−'}${formatQty(Math.abs(delta), unit)}`)

// 재고 원장: 재고가 왜 이렇게 됐는지 한 줄씩 (store-server /ledger).
// 주문 차감·복원 줄은 주문 번호를 눌러 그 주문의 메뉴를, 입고 줄은 입고 내역으로 따라간다
export default function LedgerPage() {
  const inv = useInventory()
  const isApi = inv.source === 'api'
  const [filter, setFilter] = useState<LedgerFilter>({})
  const badRange = !!filter.from && !!filter.to && filter.from > filter.to
  const ledger = useLedger(filter, isApi && !badRange)
  const [orderId, setOrderId] = useState<number | null>(null)

  const header = (
    <PageHeader title="재고 원장" description="재고가 늘고 줄어든 기록을 모두 보여 줘요. 주문 번호를 누르면 어떤 주문이었는지 볼 수 있어요">
      <SegmentTabs items={INVENTORY_TABS} />
    </PageHeader>
  )

  if (!isApi)
    return (
      <div className="page">
        {header}
        <ServerOnlyNotice source={inv.source} error={inv.error} />
      </div>
    )

  return (
    <div className="page">
      {header}
      <div className="ledger-filters">
        <select
          className="input"
          aria-label="재료"
          value={filter.ingredientId ?? ''}
          onChange={(e) => setFilter({ ...filter, ingredientId: e.target.value ? Number(e.target.value) : undefined })}
        >
          <option value="">모든 재료</option>
          {inv.ingredients.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name}
            </option>
          ))}
        </select>
        <select
          className="input"
          aria-label="종류"
          value={filter.type ?? ''}
          onChange={(e) => setFilter({ ...filter, type: (e.target.value || undefined) as LedgerType | undefined })}
        >
          <option value="">모든 종류</option>
          {LEDGER_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        <input
          className="input"
          type="date"
          aria-label="시작일"
          value={filter.from ?? ''}
          onChange={(e) => setFilter({ ...filter, from: e.target.value || undefined })}
        />
        <input
          className="input"
          type="date"
          aria-label="종료일"
          value={filter.to ?? ''}
          onChange={(e) => setFilter({ ...filter, to: e.target.value || undefined })}
        />
      </div>
      {badRange && <p className="error-text">시작일이 종료일보다 늦어요</p>}
      <section className="card grow table-card" style={{ overflowX: 'auto' }}>
        {ledger.error && <p className="error-text">{ledger.error}</p>}
        {!ledger.loading && !ledger.error && ledger.items.length === 0 ? (
          <div className="empty">
            <strong>기록이 없어요</strong>
            <p className="muted">조건을 바꿔 보거나, 주문 접수·입고·실사 보정이 생기면 여기에 쌓여요</p>
          </div>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>시각</th>
                <th>재료</th>
                <th>종류</th>
                <th>출처</th>
                <th className="num">증감</th>
                <th className="num">남은 수량</th>
              </tr>
            </thead>
            <tbody>
              {ledger.items.map((e) => (
                <tr key={e.ledgerId}>
                  <td>{formatDateTime(e.createdAt)}</td>
                  <td>
                    <b>{e.ingredientName}</b>
                  </td>
                  <td>
                    {e.typeLabel}
                    {e.reasonLabel && <span className="muted"> · {e.reasonLabel}</span>}
                  </td>
                  <td>
                    <Source item={e} onOrder={setOrderId} />
                  </td>
                  <td className={`num ${e.delta > 0 ? 'text-good' : e.delta < 0 ? 'text-danger' : 'muted'}`}>
                    <b>{signed(e.delta, e.unit)}</b>
                  </td>
                  <td className="num">{formatQty(e.stockAfter, e.unit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {ledger.loading && <p className="muted">불러오는 중이에요</p>}
        {ledger.hasMore && !ledger.loading && (
          <Button variant="secondary" onClick={() => void ledger.loadMore()}>
            더 보기
          </Button>
        )}
      </section>
      {/* key: 다른 주문을 열면 창을 새로 만들어 이전 주문의 내용·오류가 남지 않게 */}
      {orderId != null && <OrderModal key={orderId} orderId={orderId} onClose={() => setOrderId(null)} />}
    </div>
  )
}

// 출처 칸: 주문 줄은 주문 번호(누르면 주문 상세), 입고 줄은 입고 내역 링크, 나머지는 —
function Source({ item, onOrder }: { item: LedgerItem; onOrder: (id: number) => void }) {
  if (item.orderId != null)
    return (
      <button type="button" className="text-link" onClick={() => onOrder(item.orderId!)}>
        주문 #{item.orderId}
      </button>
    )
  if (item.inboundId != null)
    return (
      <Link className="text-link" to={`/inventory/inbounds?inboundId=${item.inboundId}`}>
        입고 #{item.inboundId}
      </Link>
    )
  return <span className="muted">—</span>
}

// 주문 상세 (owner-server). 어떤 메뉴가 몇 개였는지 보여 준다
function OrderModal({ orderId, onClose }: { orderId: number; onClose: () => void }) {
  const [order, setOrder] = useState<OwnerOrderResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    orderApi
      .getDetail(orderId)
      .then((o) => alive && setOrder(o))
      .catch((e) => alive && setError(apiErrorMessage(e, '주문을 불러오지 못했어요')))
    return () => {
      alive = false
    }
  }, [orderId])

  return (
    <Modal width={420}>
      <h3 className="modal-title">주문 #{orderId}</h3>
      {error && <p className="error-text">{error}</p>}
      {!order && !error && <p className="muted">불러오는 중이에요</p>}
      {order && (
        <>
          <p className="inline">
            <StatusChip status={order.status} />
            <span className="muted">접수 {order.acceptedAt ? formatDateTime(order.acceptedAt) : '—'}</span>
          </p>
          <ul className="ledger">
            {order.items.map((it, idx) => (
              <li key={idx} className="ledger-entry">
                <div className="ledger-main">
                  <span className="grow">{it.menuName}</span>
                  <b>× {it.quantity}</b>
                </div>
              </li>
            ))}
          </ul>
          <p className="muted">메뉴 금액 {formatWon(order.menuAmount)}</p>
        </>
      )}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose}>
          닫기
        </Button>
      </div>
    </Modal>
  )
}
