import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import Modal from '../../components/common/Modal'
import TextField from '../../components/common/TextField'
import Toast from '../../components/common/Toast'
import FilterChips from '../../components/common/FilterChips'
import { useInventory } from '../../hooks/inventory/useInventory'
import { useSuppliers } from '../../hooks/inventory/useSuppliers'
import { useCursorList } from '../../hooks/inventory/useCursorList'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { purchaseApi } from '../../api/inventory/purchaseApi'
import { autoOrderApi } from '../../api/inventory/autoOrderApi'
import type { AutoOrderPlan } from '../../types/autoOrder'
import { apiErrorMessage } from '../../utils/apiError'
import { formatDateTime, formatKoreanDate, formatQty, formatWon, toYmd } from '../../utils/format'
import { ConfirmModal, ServerOnlyNotice } from './shared'
import { useSubmit } from './useSubmit'
import { newRequestId } from '../../utils/requestId'
import { PO_STATUS, digits, formatYmd } from './inventoryFormat'
import type {
  Ingredient,
  IngredientSupplier,
  PurchaseOrder,
  PurchaseOrderCreateRequest,
  PurchaseOrderReceiveRequest,
  PurchaseOrderStatus,
  Supplier,
} from '../../types/inventory'

type StatusFilter = PurchaseOrderStatus | 'ALL'
const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: '전체' },
  ...(Object.keys(PO_STATUS) as PurchaseOrderStatus[]).map((s) => ({ value: s, label: PO_STATUS[s].label })),
]

// 발주서 (store-server B4, DUDU-36): 초안 작성·수정 → 확정 → 입고(일부씩 받아도 됨). 받기 전까지 취소할 수 있다
export default function PurchaseOrdersPage() {
  const inv = useInventory()
  const isApi = inv.source === 'api'
  const sup = useSuppliers(isApi)
  const { store } = useCurrentStore()
  const [status, setStatus] = useState<StatusFilter>('ALL')
  const [supplierId, setSupplierId] = useState<number | ''>('')
  const [version, setVersion] = useState(0)
  // ?id=123 으로 들어오면 그 발주서를 바로 연다 (자동 발주 화면의 '고치기')
  const [params] = useSearchParams()
  const [selectedId, setSelectedId] = useState<number | null>(() => Number(params.get('id')) || null)
  const [order, setOrder] = useState<PurchaseOrder | null>(null)
  const [orderError, setOrderError] = useState<string | null>(null)
  const [form, setForm] = useState<PurchaseOrder | 'new' | null>(null)
  const [receiving, setReceiving] = useState(false)
  const [action, setAction] = useState<'confirm' | 'cancel' | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  const [autoIds, setAutoIds] = useState<number[]>([])
  const [plan, setPlan] = useState<AutoOrderPlan | null>(null)

  // 자동 발주가 만든 발주서 번호 (목록 '자동' 표시). 목록이 바뀔 때 다시 받는다 (초안은 서버가 따로 만듦)
  useEffect(() => {
    if (!isApi) return
    autoOrderApi
      .getAutoPurchaseOrderIds(store.storeId)
      .then(setAutoIds)
      .catch(() => setAutoIds([]))
  }, [isApi, store.storeId, version])

  // 자동 발주 초안이면 근거(재료별 예측·며칠치·재고)를 같이 보여 준다
  useEffect(() => {
    setPlan(null)
    if (selectedId == null || !autoIds.includes(selectedId)) return
    let alive = true
    autoOrderApi
      .getPlan(store.storeId, selectedId)
      .then((p) => alive && setPlan(p))
      .catch(() => alive && setPlan(null))
    return () => {
      alive = false
    }
  }, [selectedId, autoIds, store.storeId])

  const filter = { status: status === 'ALL' ? undefined : status, supplierId: supplierId === '' ? undefined : supplierId }
  const list = useCursorList(
    (before) => purchaseApi.getPurchaseOrders(store.storeId, filter, before),
    `${store.storeId}:${status}:${supplierId}`,
    isApi,
    version,
    '발주서를 불러오지 못했어요',
  )

  useEffect(() => {
    if (selectedId == null) return setOrder(null)
    let alive = true
    setOrderError(null)
    purchaseApi
      .getPurchaseOrder(store.storeId, selectedId)
      .then((o) => alive && setOrder(o))
      .catch((e) => alive && setOrderError(apiErrorMessage(e, '발주서를 불러오지 못했어요')))
    return () => {
      alive = false
    }
  }, [selectedId, store.storeId])

  // 발주서가 바뀐 뒤: 상세는 응답으로 바꾸고, 목록은 다시 받는다
  const changed = (o: PurchaseOrder, message: string) => {
    setOrder(o)
    setSelectedId(o.purchaseOrderId)
    setVersion((v) => v + 1)
    setToast(message)
  }

  const header = (
    <PageHeader title="발주서" description="거래처에 보낼 발주서를 만들고, 물건이 오면 받은 만큼 입고 처리해요">
      {isApi && (
        <Button onClick={() => setForm('new')} disabled={sup.suppliers.length === 0} title={sup.suppliers.length ? undefined : '거래처를 먼저 등록해 주세요'}>
          ＋ 발주서 작성
        </Button>
      )}
    </PageHeader>
  )

  if (!isApi) return <div className="page">{header}<ServerOnlyNotice source={inv.source} error={inv.error} /></div>

  const st = order ? order.status : null
  return (
    <div className="page">
      {header}
      <div className="inline">
        <FilterChips options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        <select className="input select-chip" value={supplierId} onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : '')} aria-label="거래처">
          <option value="">모든 거래처</option>
          {sup.suppliers.map((s) => (
            <option key={s.supplierId} value={s.supplierId}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="row grow-y">
        <section className="card grow table-card">
          {list.error && <p className="error-text">{list.error}</p>}
          {!list.loading && !list.error && list.items.length === 0 ? (
            <div className="empty">
              <strong>발주서가 없어요</strong>
              <p className="muted">{sup.suppliers.length ? '＋ 발주서 작성을 눌러 만들어 보세요' : '거래처를 등록하고 재료를 연결하면 발주서를 만들 수 있어요'}</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>번호</th>
                  <th>거래처</th>
                  <th>상태</th>
                  <th>품목</th>
                  <th className="num">예상 금액</th>
                  <th>입고 예정</th>
                  <th>작성</th>
                </tr>
              </thead>
              <tbody>
                {list.items.map((o) => (
                  <tr
                    key={o.purchaseOrderId}
                    className={`clickable${o.purchaseOrderId === selectedId ? ' is-selected' : ''}`}
                    onClick={() => setSelectedId(o.purchaseOrderId)}
                  >
                    <td className="muted">
                      #{o.purchaseOrderId} {autoIds.includes(o.purchaseOrderId) && <Pill tone="blue">자동</Pill>}
                    </td>
                    <td>
                      <b>{o.supplierName}</b>
                    </td>
                    <td>
                      <Pill tone={PO_STATUS[o.status].tone}>{o.statusLabel}</Pill>
                    </td>
                    <td>{o.itemCount}개</td>
                    <td className="num">{formatWon(o.totalAmount)}</td>
                    <td className="muted">{o.expectedDate ? formatKoreanDate(o.expectedDate) : '—'}</td>
                    <td className="muted">{formatYmd(o.createdAt)}</td>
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
          {selectedId == null ? (
            <section className="card">
              <p className="muted">발주서를 누르면 품목과 입고 내역이 보여요</p>
            </section>
          ) : orderError ? (
            <section className="card">
              <p className="error-text">{orderError}</p>
            </section>
          ) : !order ? (
            <section className="card">
              <p className="muted">불러오는 중이에요</p>
            </section>
          ) : (
            <>
              <section className="card">
                <div className="inline">
                  <h3 className="grow">
                    #{order.purchaseOrderId} · {order.supplierName}
                  </h3>
                  <Pill tone={PO_STATUS[order.status].tone}>{order.statusLabel}</Pill>
                </div>
                <dl className="kv">
                  <dt>입고 예정</dt>
                  <dd>{order.expectedDate ? formatKoreanDate(order.expectedDate) : '—'}</dd>
                  <dt>예상 금액</dt>
                  <dd>{formatWon(order.totalAmount)}</dd>
                  <dt>작성</dt>
                  <dd>{formatDateTime(order.createdAt)}</dd>
                  {order.confirmedAt && (
                    <>
                      <dt>확정</dt>
                      <dd>{formatDateTime(order.confirmedAt)}</dd>
                    </>
                  )}
                  {order.cancelledAt && (
                    <>
                      <dt>취소</dt>
                      <dd>{formatDateTime(order.cancelledAt)}</dd>
                    </>
                  )}
                  {order.memo && (
                    <>
                      <dt>메모</dt>
                      <dd>{order.memo}</dd>
                    </>
                  )}
                </dl>
                <div className="inline">
                  {st === 'DRAFT' && (
                    <>
                      <Button onClick={() => setAction('confirm')}>확정</Button>
                      <Button variant="secondary" onClick={() => setForm(order)}>
                        수정
                      </Button>
                    </>
                  )}
                  {(st === 'CONFIRMED' || st === 'PARTIALLY_RECEIVED') && <Button onClick={() => setReceiving(true)}>입고 처리</Button>}
                  {(st === 'DRAFT' || st === 'CONFIRMED') && (
                    <Button variant="secondary" onClick={() => setAction('cancel')}>
                      발주 취소
                    </Button>
                  )}
                </div>
              </section>
              {plan && (
                <section className="card">
                  <div className="inline">
                    <h3 className="grow">자동 발주 근거</h3>
                    <span className="muted small">{formatDateTime(plan.computedAt)} 계산</span>
                  </div>
                  <ul className="ledger">
                    {plan.items
                      .filter((p) => p.packCount > 0)
                      .map((p) => (
                        <li key={p.ingredientId} className="ledger-entry">
                          <div className="ledger-main">
                            <b className="grow">{p.name}</b>
                            <Pill tone={p.method === 'model' ? 'blue' : 'gray'}>{p.method === 'model' ? '예측 모델' : '최근 14일 평균'}</Pill>
                          </div>
                          <div className="ledger-sub muted">
                            {p.horizonDays}일 예상 {formatQty(p.forecastTotal, p.unit)} + 안전재고 {formatQty(p.safetyStock, p.unit)} − (재고{' '}
                            {formatQty(p.stock, p.unit)}
                            {p.incoming > 0 && ` + 오는 중 ${formatQty(p.incoming, p.unit)}`}) → {formatQty(p.orderQty, p.unit)}
                          </div>
                        </li>
                      ))}
                  </ul>
                  <p className="muted small">기록 {Math.max(...plan.items.map((p) => p.historyDays))}일 · 확정 전에 수정할 수 있어요</p>
                </section>
              )}
              <section className="card grow">
                <h3>품목</h3>
                <ul className="ledger">
                  {order.items.map((it) => (
                    <li key={it.purchaseOrderItemId} className="ledger-entry">
                      <div className="ledger-main">
                        <b className="grow">{it.ingredientName}</b>
                        <span>
                          {it.packName} {it.packCount}개
                        </span>
                        <b>{formatWon(it.lineAmount)}</b>
                      </div>
                      <div className="ledger-sub muted">
                        주문 {formatQty(it.orderedQty, it.unit)} · 받음 {formatQty(it.receivedQty, it.unit)}
                        {it.remainingQty > 0 && st !== 'DRAFT' && st !== 'CANCELLED' && <span className="text-danger">남음 {formatQty(it.remainingQty, it.unit)}</span>}
                      </div>
                    </li>
                  ))}
                </ul>
                {order.inbounds.length > 0 && (
                  <>
                    <h3>이 발주서로 받은 입고</h3>
                    <ul className="ledger">
                      {order.inbounds.map((b) => (
                        <li key={b.inboundId} className="ledger-entry">
                          <div className="ledger-main">
                            <Link to={`/inventory/inbounds?inboundId=${b.inboundId}`} className="text-link small grow">
                              {formatDateTime(b.receivedAt)} · {b.itemCount}개 품목
                            </Link>
                            <b>{formatWon(b.totalAmount)}</b>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </section>
            </>
          )}
        </aside>
      </div>
      {form && (
        <OrderFormModal
          order={form === 'new' ? null : form}
          suppliers={sup.suppliers}
          ingredients={inv.ingredients}
          loadLinks={async (id) => (await purchaseApi.getSupplier(store.storeId, id)).items}
          onClose={() => setForm(null)}
          onSubmit={async (req) => {
            const saved =
              form === 'new'
                ? await purchaseApi.createPurchaseOrder(store.storeId, req)
                : await purchaseApi.updatePurchaseOrder(store.storeId, form.purchaseOrderId, req)
            setForm(null)
            changed(saved, form === 'new' ? `${saved.supplierName} 발주서 초안을 만들었어요. 확정해야 입고할 수 있어요` : '발주서를 수정했어요')
          }}
        />
      )}
      {action && order && (
        <ConfirmModal
          title={action === 'confirm' ? `#${order.purchaseOrderId} 발주서를 확정할까요?` : `#${order.purchaseOrderId} 발주서를 취소할까요?`}
          body={
            action === 'confirm'
              ? `확정하면 품목을 더 바꿀 수 없고, 물건이 오면 입고 처리할 수 있어요. 예상 금액 ${formatWon(order.totalAmount)}`
              : '취소한 발주서는 되돌릴 수 없어요. 재고는 바뀌지 않아요.'
          }
          confirmLabel={action === 'confirm' ? '확정' : '발주 취소'}
          onClose={() => setAction(null)}
          onConfirm={async () => {
            const saved =
              action === 'confirm'
                ? await purchaseApi.confirmPurchaseOrder(store.storeId, order.purchaseOrderId)
                : await purchaseApi.cancelPurchaseOrder(store.storeId, order.purchaseOrderId)
            setAction(null)
            changed(saved, action === 'confirm' ? '발주서를 확정했어요' : '발주서를 취소했어요')
          }}
        />
      )}
      {receiving && order && (
        <ReceiveModal
          order={order}
          onClose={() => setReceiving(false)}
          onSubmit={async (req, requestId) => {
            const saved = await purchaseApi.receivePurchaseOrder(store.storeId, order.purchaseOrderId, req, requestId)
            await inv.refresh()
            setReceiving(false)
            changed(saved, saved.status === 'RECEIVED' ? '입고 완료했어요. 재고에 반영됐어요' : '받은 만큼 입고했어요. 남은 품목은 다음에 받을 수 있어요')
          }}
        />
      )}
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}

// 발주서 작성·수정: 거래처를 고르면 그 거래처와 연결한 재료가 나오고, 포장 개수를 적은 재료만 들어간다.
// 포장·가격은 서버가 연결 값에서 복사한다. 수정은 거래처를 바꿀 수 없다
function OrderFormModal({
  order,
  suppliers,
  ingredients,
  loadLinks,
  onClose,
  onSubmit,
}: {
  order: PurchaseOrder | null
  suppliers: Supplier[]
  ingredients: Ingredient[]
  loadLinks: (supplierId: number) => Promise<IngredientSupplier[]>
  onClose: () => void
  onSubmit: (req: PurchaseOrderCreateRequest) => Promise<void>
}) {
  const [supplierId, setSupplierId] = useState<number | ''>(order?.supplierId ?? suppliers[0]?.supplierId ?? '')
  const [links, setLinks] = useState<IngredientSupplier[] | null>(null)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [counts, setCounts] = useState<Record<number, string>>(() =>
    Object.fromEntries((order?.items ?? []).map((it) => [it.ingredientId, String(it.packCount)])),
  )
  const [expectedDate, setExpectedDate] = useState(order?.expectedDate ?? '')
  const [memo, setMemo] = useState(order?.memo ?? '')
  const { busy, error, run } = useSubmit()

  useEffect(() => {
    if (supplierId === '') return
    let alive = true
    setLinks(null)
    setLinkError(null)
    loadLinks(supplierId)
      .then((l) => alive && setLinks(l))
      .catch((e) => alive && setLinkError(apiErrorMessage(e, '거래처 재료를 불러오지 못했어요')))
    return () => {
      alive = false
    }
    // loadLinks 는 매번 새로 만들어진다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supplierId])

  // 수정할 때 연결이 해제된 재료도 보여 준다 (서버가 거절하므로 빼라고 안내)
  const orphan = (order?.items ?? []).filter((it) => links && !links.some((l) => l.ingredientId === it.ingredientId))
  const rows = links ?? []
  const lines = Object.entries(counts)
    .filter(([, v]) => Number(v) > 0)
    .map(([id, v]) => ({ ingredientId: Number(id), packCount: Number(v) }))
  const total = lines.reduce((sum, l) => sum + (rows.find((r) => r.ingredientId === l.ingredientId)?.packPrice ?? 0) * l.packCount, 0)

  return (
    <Modal width={620}>
      <h3 className="modal-title">{order ? `#${order.purchaseOrderId} 발주서 수정` : '발주서 작성'}</h3>
      <label className="field">
        <span>거래처</span>
        <select
          className="input"
          value={supplierId}
          disabled={!!order}
          onChange={(e) => {
            setSupplierId(Number(e.target.value))
            setCounts({})
          }}
        >
          {order && !suppliers.some((s) => s.supplierId === order.supplierId) && <option value={order.supplierId}>{order.supplierName}</option>}
          {suppliers.map((s) => (
            <option key={s.supplierId} value={s.supplierId}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {linkError && <p className="error-text">{linkError}</p>}
      {links && rows.length === 0 && <p className="muted">이 거래처와 연결한 재료가 없어요. 거래처 화면에서 재료를 먼저 연결해 주세요</p>}
      {rows.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>재료</th>
              <th>현재 / 안전</th>
              <th>포장</th>
              <th>개수</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => {
              const ing = ingredients.find((i) => i.id === l.ingredientId)
              const short = ing && ing.stock < ing.safetyStock
              return (
                <tr key={l.ingredientSupplierId}>
                  <td>
                    <b>{l.ingredientName}</b> {short && <Pill tone="red">부족</Pill>}
                  </td>
                  <td className="muted">{ing ? `${formatQty(ing.stock, ing.unit)} / ${formatQty(ing.safetyStock, ing.unit)}` : '—'}</td>
                  <td className="muted">
                    {l.packName} {formatQty(l.packQty, l.unit)} · {formatWon(l.packPrice)}
                  </td>
                  <td>
                    <span className="input-wrap qty-input">
                      <input
                        className="input"
                        inputMode="numeric"
                        aria-label={`${l.ingredientName} 포장 개수`}
                        placeholder="0"
                        value={counts[l.ingredientId] ?? ''}
                        onChange={(e) => setCounts((prev) => ({ ...prev, [l.ingredientId]: digits(e.target.value) }))}
                      />
                      <span className="input-suffix">{l.packName}</span>
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {orphan.length > 0 && (
        <p className="error-text">
          {orphan.map((o) => o.ingredientName).join(', ')}은(는) 이 거래처와 연결이 해제됐어요. 수정하면 발주서에서 빠져요
        </p>
      )}
      <TextField label="입고 예정일 (선택)" type="date" min={toYmd(new Date())} value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
      <TextField label="메모 (선택)" value={memo} maxLength={255} onChange={(e) => setMemo(e.target.value)} />
      <div className="soft-row">
        <span className="muted">{lines.length}개 품목 · 예상 금액</span>
        <b>{formatWon(total)}</b>
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button
          disabled={supplierId === '' || !links || lines.filter((l) => rows.some((r) => r.ingredientId === l.ingredientId)).length === 0 || busy}
          onClick={() =>
            run(
              () =>
                onSubmit({
                  supplierId: Number(supplierId),
                  expectedDate: expectedDate || null,
                  memo: memo.trim() || null,
                  items: lines.filter((l) => rows.some((r) => r.ingredientId === l.ingredientId)),
                }),
              '저장하지 못했어요. 잠시 후 다시 시도해 주세요',
            )
          }
        >
          {busy ? '저장 중…' : order ? '저장' : '초안 만들기'}
        </Button>
      </div>
    </Modal>
  )
}

interface ReceiveLine {
  on: boolean
  quantity: string
  amount: string
  amountTouched: boolean
}

// 받을 양으로 예상 금액 계산: 포장 가격 × (받은 양 ÷ 포장 양)
const estimate = (quantity: number, packQty: number, packPrice: number) => String(Math.round((quantity / packQty) * packPrice))

// 발주서 입고: 받은 품목만 체크하고, 실제로 받은 양(기준 단위)과 쓴 돈을 적는다. 기본값은 남은 양과 그 예상 금액
function ReceiveModal({
  order,
  onClose,
  onSubmit,
}: {
  order: PurchaseOrder
  onClose: () => void
  // requestId: 이 모달을 연 동안 같은 번호 (다시 눌러도 서버가 한 번만 입고)
  onSubmit: (req: PurchaseOrderReceiveRequest, requestId: string) => Promise<void>
}) {
  const [requestId] = useState(newRequestId)
  const [lines, setLines] = useState<Record<number, ReceiveLine>>(() =>
    Object.fromEntries(
      order.items.map((it) => [
        it.purchaseOrderItemId,
        {
          on: it.remainingQty > 0,
          quantity: it.remainingQty > 0 ? String(it.remainingQty) : '',
          amount: it.remainingQty > 0 ? estimate(it.remainingQty, it.packQty, it.packPrice) : '',
          amountTouched: false,
        },
      ]),
    ),
  )
  const [memo, setMemo] = useState('')
  const { busy, error, run } = useSubmit()
  const set = (id: number, patch: Partial<ReceiveLine>) => setLines((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }))
  const picked = order.items.filter((it) => lines[it.purchaseOrderItemId].on)
  const ok = picked.length > 0 && picked.every((it) => Number(lines[it.purchaseOrderItemId].quantity) > 0 && lines[it.purchaseOrderItemId].amount !== '')
  const total = picked.reduce((sum, it) => sum + (Number(lines[it.purchaseOrderItemId].amount) || 0), 0)

  return (
    <Modal width={680}>
      <h3 className="modal-title">
        #{order.purchaseOrderId} · {order.supplierName} 입고
      </h3>
      <p className="muted">받은 품목만 체크하세요. 주문보다 많거나 적게 받았으면 실제 받은 양으로 고치면 돼요.</p>
      <table className="table">
        <thead>
          <tr>
            <th className="check-col" />
            <th>재료</th>
            <th>남은 양</th>
            <th>받은 양</th>
            <th>금액</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((it) => {
            const l = lines[it.purchaseOrderItemId]
            return (
              <tr key={it.purchaseOrderItemId} className={l.on ? '' : 'is-off'}>
                <td>
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={l.on}
                    aria-label={`${it.ingredientName} 입고`}
                    onChange={(e) => set(it.purchaseOrderItemId, { on: e.target.checked })}
                  />
                </td>
                <td>
                  <b>{it.ingredientName}</b>
                </td>
                <td className="muted">{formatQty(it.remainingQty, it.unit)}</td>
                <td>
                  <span className="input-wrap qty-input">
                    <input
                      className="input"
                      inputMode="numeric"
                      disabled={!l.on}
                      aria-label={`${it.ingredientName} 받은 양`}
                      value={l.quantity}
                      onChange={(e) => {
                        const quantity = digits(e.target.value)
                        set(it.purchaseOrderItemId, {
                          quantity,
                          ...(l.amountTouched ? {} : { amount: quantity ? estimate(Number(quantity), it.packQty, it.packPrice) : '' }),
                        })
                      }}
                    />
                    <span className="input-suffix">{it.unit}</span>
                  </span>
                </td>
                <td>
                  <span className="input-wrap qty-input">
                    <input
                      className="input"
                      inputMode="numeric"
                      disabled={!l.on}
                      aria-label={`${it.ingredientName} 금액`}
                      value={l.amount}
                      onChange={(e) => set(it.purchaseOrderItemId, { amount: digits(e.target.value), amountTouched: true })}
                    />
                    <span className="input-suffix">원</span>
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <TextField label="메모 (선택)" value={memo} maxLength={255} placeholder="송장 번호 등" onChange={(e) => setMemo(e.target.value)} />
      <div className="soft-row">
        <span className="muted">{picked.length}개 품목 · 합계</span>
        <b>{formatWon(total)}</b>
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button
          disabled={!ok || busy}
          onClick={() =>
            run(
              () =>
                onSubmit({
                  memo: memo.trim() || null,
                  items: picked.map((it) => ({
                    purchaseOrderItemId: it.purchaseOrderItemId,
                    quantity: Number(lines[it.purchaseOrderItemId].quantity),
                    amount: Number(lines[it.purchaseOrderItemId].amount),
                  })),
                }, requestId),
              '입고하지 못했어요. 잠시 후 다시 시도해 주세요',
            )
          }
        >
          {busy ? '저장 중…' : '입고'}
        </Button>
      </div>
    </Modal>
  )
}
