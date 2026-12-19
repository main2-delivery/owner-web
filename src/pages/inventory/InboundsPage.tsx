import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import SegmentTabs from '../../components/common/SegmentTabs'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import Toast from '../../components/common/Toast'
import { INVENTORY_TABS } from '../../constants/sales'
import { useInventory } from '../../hooks/inventory/useInventory'
import { useSuppliers } from '../../hooks/inventory/useSuppliers'
import { useCursorList } from '../../hooks/inventory/useCursorList'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { purchaseApi } from '../../api/inventory/purchaseApi'
import { apiErrorMessage } from '../../utils/apiError'
import { formatDateTime, formatQty, formatWon } from '../../utils/format'
import { ServerOnlyNotice } from './shared'
import InboundModal from './InboundModal'
import type { Inbound } from '../../types/inventory'

// 입고 내역 (store-server B3, DUDU-36): 송장 단위 목록(최신순) + 품목별 받은 양·금액·단위당 가격.
// 직접 입고도 여기서 등록한다. 발주서로 받은 입고는 발주서 번호가 붙는다
export default function InboundsPage() {
  const inv = useInventory()
  const isApi = inv.source === 'api'
  const sup = useSuppliers(isApi)
  const { store } = useCurrentStore()
  const [params, setParams] = useSearchParams()
  const selectedId = params.get('inboundId') ? Number(params.get('inboundId')) : null
  const [supplierId, setSupplierId] = useState<number | ''>('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [version, setVersion] = useState(0)
  const [detail, setDetail] = useState<Inbound | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const filter = { supplierId: supplierId === '' ? undefined : supplierId, from: from || undefined, to: to || undefined }
  const badRange = !!from && !!to && from > to
  const list = useCursorList(
    (before) => purchaseApi.getInbounds(store.storeId, filter, before),
    `${store.storeId}:${supplierId}:${from}:${to}`,
    isApi && !badRange,
    version,
    '입고 내역을 불러오지 못했어요',
  )

  const select = (id: number | null) => setParams(id == null ? {} : { inboundId: String(id) }, { replace: true })

  useEffect(() => {
    if (!isApi || selectedId == null) return setDetail(null)
    let alive = true
    setDetailError(null)
    purchaseApi
      .getInbound(store.storeId, selectedId)
      .then((d) => alive && setDetail(d))
      .catch((e) => alive && setDetailError(apiErrorMessage(e, '입고 기록을 불러오지 못했어요')))
    return () => {
      alive = false
    }
  }, [isApi, selectedId, store.storeId])

  const header = (
    <PageHeader title="입고 내역" description="받은 물건과 실제로 쓴 돈이 송장 단위로 남아요">
      <SegmentTabs items={INVENTORY_TABS} />
      {isApi && (
        <Button onClick={() => setCreating(true)} disabled={inv.ingredients.length === 0}>
          ＋ 입고 등록
        </Button>
      )}
    </PageHeader>
  )

  if (!isApi) return <div className="page">{header}<ServerOnlyNotice source={inv.source} error={inv.error} /></div>

  return (
    <div className="page">
      {header}
      <div className="inline">
        <select className="input select-chip" value={supplierId} onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : '')} aria-label="거래처">
          <option value="">모든 거래처</option>
          {sup.suppliers.map((s) => (
            <option key={s.supplierId} value={s.supplierId}>
              {s.name}
            </option>
          ))}
        </select>
        <input className="input select-chip" type="date" aria-label="시작일" value={from} onChange={(e) => setFrom(e.target.value)} />
        <span className="muted">~</span>
        <input className="input select-chip" type="date" aria-label="종료일" value={to} onChange={(e) => setTo(e.target.value)} />
        {badRange && <span className="text-danger">시작일이 종료일보다 늦어요</span>}
      </div>
      <div className="row grow-y">
        <section className="card grow table-card">
          {list.error && <p className="error-text">{list.error}</p>}
          {!list.loading && !list.error && list.items.length === 0 ? (
            <div className="empty">
              <strong>입고 기록이 없어요</strong>
              <p className="muted">물건을 받으면 ＋ 입고 등록이나 발주서의 입고 처리로 남겨 주세요</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>받은 시각</th>
                  <th>거래처</th>
                  <th>품목</th>
                  <th className="num">금액</th>
                  <th>발주서</th>
                  <th>메모</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((b) => (
                  <tr key={b.inboundId} className={`clickable${b.inboundId === selectedId ? ' is-selected' : ''}`} onClick={() => select(b.inboundId)}>
                    <td>{formatDateTime(b.receivedAt)}</td>
                    <td>
                      <b>{b.supplierName ?? '거래처 없음'}</b>
                    </td>
                    <td>{b.itemCount}개</td>
                    <td className="num">{formatWon(b.totalAmount)}</td>
                    <td className="muted">{b.purchaseOrderId ? `#${b.purchaseOrderId}` : '직접 입고'}</td>
                    <td className="muted ellipsis">{b.memo ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {list.loading && <p className="muted">불러오는 중이에요</p>}
          {list.hasMore && !list.loading && (
            <Button variant="secondary" onClick={() => void list.loadMore()}>
              더 보기
            </Button>
          )}
        </section>
        <aside className="col w-380">
          <section className="card grow">
            {selectedId == null ? (
              <p className="muted">입고 기록을 누르면 품목이 보여요</p>
            ) : detailError ? (
              <p className="error-text">{detailError}</p>
            ) : !detail ? (
              <p className="muted">불러오는 중이에요</p>
            ) : (
              <>
                <div className="inline">
                  <h3 className="grow">{detail.supplierName ?? '거래처 없음'}</h3>
                  <Pill tone={detail.purchaseOrderId ? 'blue' : 'gray'}>{detail.purchaseOrderId ? `발주서 #${detail.purchaseOrderId}` : '직접 입고'}</Pill>
                </div>
                <dl className="kv">
                  <dt>받은 시각</dt>
                  <dd>{formatDateTime(detail.receivedAt)}</dd>
                  <dt>기록한 시각</dt>
                  <dd>{formatDateTime(detail.createdAt)}</dd>
                  <dt>합계</dt>
                  <dd>
                    <b>{formatWon(detail.totalAmount)}</b>
                  </dd>
                  {detail.memo && (
                    <>
                      <dt>메모</dt>
                      <dd>{detail.memo}</dd>
                    </>
                  )}
                </dl>
                <ul className="ledger">
                  {detail.items.map((it) => (
                    <li key={it.inboundItemId} className="ledger-entry">
                      <div className="ledger-main">
                        <b className="grow">{it.ingredientName}</b>
                        <span className="text-good">+{formatQty(it.quantity, it.unit)}</span>
                        <b>{formatWon(it.amount)}</b>
                      </div>
                      <div className="ledger-sub muted">
                        {it.unit}당 {it.unitPrice.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}원
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </aside>
      </div>
      {creating && (
        <InboundModal
          ingredients={inv.ingredients}
          suppliers={sup.suppliers}
          onClose={() => setCreating(false)}
          onSubmit={async (req) => {
            const saved = await purchaseApi.createInbound(store.storeId, req)
            await inv.refresh()
            setCreating(false)
            setVersion((v) => v + 1)
            select(saved.inboundId)
            setToast(`${saved.items.length}개 품목을 입고했어요 · 합계 ${formatWon(saved.totalAmount)}`)
          }}
        />
      )}
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}
