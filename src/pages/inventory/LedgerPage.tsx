import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import SegmentTabs from '../../components/common/SegmentTabs'
import FilterChips from '../../components/common/FilterChips'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import StatusChip from '../../components/common/StatusChip'
import { INVENTORY_TABS } from '../../constants/sales'
import { useInventory } from '../../hooks/inventory/useInventory'
import { useLedgerPeriod } from '../../hooks/inventory/useLedgerPeriod'
import { orderApi, type OwnerOrderResponse } from '../../api/order/orderApi'
import { formatDateTime, formatQty, formatWon, toYmd } from '../../utils/format'
import { apiErrorMessage } from '../../utils/apiError'
import { ServerOnlyNotice } from './shared'
import type { LedgerItem, LedgerType } from '../../types/inventory'

const LEDGER_TYPES: { value: LedgerType; label: string }[] = [
  { value: 'INITIAL', label: '최초등록' },
  { value: 'ADJUST', label: '조정' },
  { value: 'INBOUND', label: '입고' },
  { value: 'DEDUCT', label: '주문 차감' },
  { value: 'RESTORE', label: '주문 취소 복원' },
]

type Range = 'TODAY' | 'WEEK' | 'MONTH' | 'CUSTOM'
const RANGES: { value: Range; label: string }[] = [
  { value: 'TODAY', label: '오늘' },
  { value: 'WEEK', label: '최근 7일' },
  { value: 'MONTH', label: '최근 30일' },
  { value: 'CUSTOM', label: '직접 선택' },
]
const PERIOD_LIMIT = 500 // 서버와 같은 값 (넘으면 truncated)

const daysAgo = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return toYmd(d)
}
const rangeOf = (r: Exclude<Range, 'CUSTOM'>) => ({ from: daysAgo(r === 'TODAY' ? 0 : r === 'WEEK' ? 6 : 29), to: daysAgo(0) })

const signed = (delta: number, unit: string) => (delta === 0 ? `±0${unit}` : `${delta > 0 ? '+' : '−'}${formatQty(Math.abs(delta), unit)}`)

// 재고 원장 (장부형): 기간을 정하면 그 기간 기록을 오래된 순으로 한 표에 전부 보여 준다 (표 안에서 스크롤, 최대 500줄).
// 재료를 고르면 맨 위 기초·맨 아래 기말이 붙고, 줄마다 "남은 수량"이 잔액이다. 보이는 그대로 CSV(엑셀)로 내보낼 수 있다.
// 주문 차감·복원 줄은 주문 번호를 눌러 그 주문의 메뉴를, 입고 줄은 입고 내역으로 따라간다
export default function LedgerPage() {
  const inv = useInventory()
  const isApi = inv.source === 'api'
  const [range, setRange] = useState<Range>('TODAY')
  const [from, setFrom] = useState(() => rangeOf('TODAY').from)
  const [to, setTo] = useState(() => rangeOf('TODAY').to)
  const [ingredientId, setIngredientId] = useState<number | undefined>()
  const [type, setType] = useState<LedgerType | undefined>()
  const badRange = !from || !to || from > to
  const ledger = useLedgerPeriod({ ingredientId, type, from, to }, isApi && !badRange)
  const [orderId, setOrderId] = useState<number | null>(null)

  const pickRange = (r: Range) => {
    setRange(r)
    if (r === 'CUSTOM') return
    const next = rangeOf(r)
    setFrom(next.from)
    setTo(next.to)
  }

  const unit = ledger.items[0]?.unit ?? (ingredientId != null ? (inv.ingredients.find((i) => i.id === ingredientId)?.unit ?? '') : '')
  const showBalance = ingredientId != null && ledger.opening != null && ledger.closing != null
  const sum = (types: LedgerType[]) => ledger.items.filter((e) => types.includes(e.type)).reduce((a, e) => a + e.delta, 0)

  const exportCsv = () => {
    const ingredientName = inv.ingredients.find((i) => i.id === ingredientId)?.name ?? ''
    const rows: (string | number)[][] = [['시각', '재료', '종류', '사유', '출처', '증감', '남은 수량', '단위']]
    if (showBalance) rows.push([from, ingredientName, '기초', '', '', '', ledger.opening!, unit])
    for (const e of ledger.items)
      rows.push([
        e.createdAt.replace('T', ' '),
        e.ingredientName,
        e.typeLabel,
        e.reasonLabel ?? '',
        e.orderId != null ? `주문 #${e.orderId}` : e.inboundId != null ? `입고 #${e.inboundId}` : '',
        e.delta,
        e.stockAfter,
        e.unit,
      ])
    if (showBalance) rows.push([to, ingredientName, '기말', '', '', '', ledger.closing!, unit])
    const cell = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v))
    // BOM: 엑셀이 UTF-8 한글을 깨지 않고 열게
    const blob = new Blob(['\uFEFF' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `재고원장_${from}_${to}${ingredientName ? `_${ingredientName}` : ''}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  const header = (
    <PageHeader title="재고 원장" description="기간 안에 재고가 늘고 줄어든 기록을 모두 보여 줘요. 재료를 고르면 기초·기말 재고도 함께 보여요">
      <SegmentTabs items={INVENTORY_TABS} />
      {isApi && (
        <Button variant="secondary" disabled={ledger.items.length === 0 || ledger.loading} onClick={exportCsv}>
          엑셀로 내보내기
        </Button>
      )}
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
      <FilterChips options={RANGES} value={range} onChange={pickRange} />
      <div className="ledger-filters wide">
        <input
          className="input"
          type="date"
          aria-label="시작일"
          value={from}
          onChange={(e) => {
            setRange('CUSTOM')
            setFrom(e.target.value)
          }}
        />
        <input
          className="input"
          type="date"
          aria-label="종료일"
          value={to}
          onChange={(e) => {
            setRange('CUSTOM')
            setTo(e.target.value)
          }}
        />
        <select
          className="input"
          aria-label="재료"
          value={ingredientId ?? ''}
          onChange={(e) => setIngredientId(e.target.value ? Number(e.target.value) : undefined)}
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
          value={type ?? ''}
          onChange={(e) => setType((e.target.value || undefined) as LedgerType | undefined)}
        >
          <option value="">모든 종류</option>
          {LEDGER_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      {badRange && <p className="error-text">시작일이 종료일보다 늦어요</p>}
      {ledger.truncated && (
        <p className="error-text">기록이 많아 앞의 {PERIOD_LIMIT}줄까지만 보여 줘요. 기간을 줄이거나 재료를 골라 주세요</p>
      )}
      {showBalance && !ledger.truncated && (
        <div className="ledger-summary muted">
          <span>
            기초 <b>{formatQty(ledger.opening!, unit)}</b>
          </span>
          <span>입고 {signed(sum(['INBOUND']), unit)}</span>
          <span>주문 차감 {signed(sum(['DEDUCT', 'RESTORE']), unit)}</span>
          {ledger.items.some((e) => e.type === 'INITIAL') && <span>최초등록 {signed(sum(['INITIAL']), unit)}</span>}
          <span>조정 {signed(sum(['ADJUST']), unit)}</span>
          <span>
            기말 <b>{formatQty(ledger.closing!, unit)}</b>
          </span>
        </div>
      )}
      <section className="card grow table-card ledger-scroll">
        {ledger.error && <p className="error-text">{ledger.error}</p>}
        {ledger.loading && <p className="muted">불러오는 중이에요</p>}
        {!ledger.loading && !ledger.error && ledger.items.length === 0 && !showBalance ? (
          <div className="empty">
            <strong>이 기간에는 기록이 없어요</strong>
            <p className="muted">기간을 넓혀 보거나, 주문 접수·입고·실사 보정이 생기면 여기에 쌓여요</p>
          </div>
        ) : (
          !ledger.loading && (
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
                {showBalance && (
                  <tr className="ledger-balance">
                    <td colSpan={5}>기초 ({from} 시작 전)</td>
                    <td className="num">{formatQty(ledger.opening!, unit)}</td>
                  </tr>
                )}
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
                {showBalance && (
                  <tr className="ledger-balance">
                    <td colSpan={5}>기말 ({to} 끝)</td>
                    <td className="num">{formatQty(ledger.closing!, unit)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          )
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
