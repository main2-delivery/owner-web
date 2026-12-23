import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import Toggle from '../../components/common/Toggle'
import Toast from '../../components/common/Toast'
import FilterChips from '../../components/common/FilterChips'
import { useInventory } from '../../hooks/inventory/useInventory'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { autoOrderApi } from '../../api/inventory/autoOrderApi'
import { purchaseApi } from '../../api/inventory/purchaseApi'
import { apiErrorMessage } from '../../utils/apiError'
import { formatDateTime, formatQty, formatWon } from '../../utils/format'
import { ConfirmModal, ServerOnlyNotice } from './shared'
import { formatYmd } from './inventoryFormat'
import type { AutoOrderIngredient, AutoOrderPlan, AutoOrderRun, AutoOrderStatus } from '../../types/autoOrder'
import type { PurchaseOrder } from '../../types/inventory'

const ACTION_LABEL: Record<string, string> = {
  CREATED: '초안을 만들었어요',
  UPDATED: '초안에 더했어요',
  SKIPPED_TODAY: '오늘 이미 초안에 있어요',
  NO_ORDER: '시킬 양이 없어요',
  FAILED: '계산하지 못했어요',
}

interface Draft {
  order: PurchaseOrder
  plan: AutoOrderPlan | null
}

type TableFilter = 'PROBLEM' | 'ALL'

// 자동 발주 (DUDU-42). 위에서 아래로 "할 일 → 막힌 것 → 설정".
// 1) 확정 기다리는 자동 초안 (거래처별, 품목마다 이유, 여기서 바로 확정)
// 2) 안전재고 밑인데 자동 발주가 못 도는 재료 (지금 문제인 것만)
// 3) 설정 (켜기/끄기·재료별·배송기간·계산 방법) 은 접어 둔다
export default function PurchaseSuggestionPage() {
  const inv = useInventory()
  const isApi = inv.source === 'api'
  const { store } = useCurrentStore()
  const [status, setStatus] = useState<AutoOrderStatus | null>(null)
  const [drafts, setDrafts] = useState<Draft[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [run, setRun] = useState<AutoOrderRun | null>(null)
  const [confirming, setConfirming] = useState<PurchaseOrder | null>(null)
  const [showSettings, setShowSettings] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const reload = useCallback(async () => {
    if (!isApi) return
    try {
      const [s, autoIds, list] = await Promise.all([
        autoOrderApi.getStatus(store.storeId),
        autoOrderApi.getAutoPurchaseOrderIds(store.storeId),
        purchaseApi.getPurchaseOrders(store.storeId, { status: 'DRAFT' }, undefined, 100),
      ])
      const ids = list.items.map((d) => d.purchaseOrderId).filter((id) => autoIds.includes(id))
      const loaded = await Promise.all(
        ids.map(async (id) => ({
          order: await purchaseApi.getPurchaseOrder(store.storeId, id),
          plan: await autoOrderApi.getPlan(store.storeId, id).catch(() => null),
        })),
      )
      setStatus(s)
      setDrafts(loaded)
      setError(null)
    } catch (e) {
      setError(apiErrorMessage(e, '자동 발주 정보를 불러오지 못했어요'))
    }
  }, [isApi, store.storeId])

  useEffect(() => {
    void reload()
  }, [reload])

  // 요청 하나를 보내고 응답(새 점검 상태)으로 바꾼다
  const apply = async (task: () => Promise<AutoOrderStatus>, done?: string) => {
    setBusy(true)
    try {
      setStatus(await task())
      if (done) setToast(done)
    } catch (e) {
      setToast(apiErrorMessage(e, '저장하지 못했어요'))
    } finally {
      setBusy(false)
    }
  }

  const runNow = async () => {
    setBusy(true)
    try {
      const r = await autoOrderApi.run(store.storeId)
      setRun(r)
      setToast(r.suppliers.length ? '확인했어요' : '안전재고 밑으로 내려간 재료가 없어요')
      await reload()
    } catch (e) {
      setToast(apiErrorMessage(e, '확인하지 못했어요'))
    } finally {
      setBusy(false)
    }
  }

  // 지금 안전재고 밑인데 자동 발주가 못 도는 재료 (기본 거래처 없음 등)
  const blocked = useMemo(
    () => (status?.ingredients ?? []).filter((i) => i.autoOrder && i.belowSafety && i.problems.length > 0),
    [status],
  )
  const belowCount = (status?.ingredients ?? []).filter((i) => i.autoOrder && i.belowSafety).length

  const header = (
    <PageHeader title="자동 발주" description="재고가 안전재고 밑으로 내려가면 예측해서 발주서 초안을 만들어요. 확정은 직접 해요">
    </PageHeader>
  )
  if (!isApi) return <div className="page">{header}<ServerOnlyNotice source={inv.source} error={inv.error} /></div>

  return (
    <div className="page">
      {header}
      {error && <p className="error-text">{error}</p>}
      <div className="col" style={{ maxWidth: 1040, gap: 16 }}>
        {/* 상태 한 줄: 켜짐/꺼짐 + 지금 확인 */}
        <section className={`soft-row${status && !status.enabled ? ' orange' : ''}`}>
          <div>
            <b>자동 발주 {status?.enabled ? '켜짐' : '꺼짐'}</b>
            <p className="muted">
              {status && !status.enabled
                ? belowCount > 0
                  ? `꺼져 있어서 안전재고 밑 재료 ${belowCount}개가 발주되지 않아요`
                  : '켜면 재고가 안전재고 밑으로 내려갈 때 초안을 만들어요'
                : '주문·폐기·실사로 재고가 줄면 서버가 알아서 확인해요'}
            </p>
          </div>
          <div className="inline">
            <Button variant="secondary" onClick={() => void runNow()} disabled={busy || !status?.enabled}>
              지금 확인
            </Button>
            <Toggle
              label="자동 발주"
              checked={!!status?.enabled}
              disabled={busy || !status}
              onChange={(next) => void apply(() => autoOrderApi.setEnabled(store.storeId, next), next ? '자동 발주를 켰어요' : '자동 발주를 껐어요')}
            />
          </div>
        </section>
        {run && run.suppliers.length > 0 && (
          <p className="muted small">
            방금 확인:{' '}
            {run.suppliers
              .map((s) => `${s.supplierName} ${ACTION_LABEL[s.action] ?? s.action}${s.action === 'FAILED' && s.message ? ` (${s.message})` : ''}`)
              .join(' · ')}
          </p>
        )}

        {/* 1. 할 일: 확정 기다리는 초안 */}
        <h3 style={{ margin: '8px 0 0' }}>확정을 기다리는 초안 {drafts && drafts.length > 0 && <span className="muted">{drafts.length}건</span>}</h3>
        {drafts === null ? (
          <p className="muted">불러오는 중이에요</p>
        ) : drafts.length === 0 ? (
          <section className="card">
            <b>지금 확정할 초안이 없어요</b>
            <p className="muted">재고가 안전재고 밑으로 내려가면 거래처별로 여기에 초안이 생겨요</p>
          </section>
        ) : (
          drafts.map((d) => <DraftCard key={d.order.purchaseOrderId} draft={d} onConfirm={() => setConfirming(d.order)} />)
        )}

        {/* 2. 막힌 것: 안전재고 밑인데 자동 발주가 못 도는 재료 */}
        {blocked.length > 0 && (
          <>
            <h3 style={{ margin: '8px 0 0' }}>
              자동 발주가 안 되는 재료 <span className="muted">{blocked.length}개</span>
            </h3>
            <section className="card">
              <p className="muted">안전재고 밑인데 아래 이유로 초안에 못 넣었어요. 고치면 "지금 확인"을 눌러 주세요</p>
              <ul className="ledger">
                {blocked.map((i) => (
                  <li key={i.ingredientId} className="ledger-entry">
                    <div className="ledger-main">
                      <b className="grow">{i.name}</b>
                      <span className="muted">
                        재고 {formatQty(i.stock, i.unit)} / 안전재고 {formatQty(i.safetyStock, i.unit)}
                      </span>
                    </div>
                    <div className="ledger-sub">
                      <span className="grow">
                        {i.problems.includes('NO_DEFAULT_SUPPLIER') && <Pill tone="red">기본 거래처 없음</Pill>}
                      </span>
                      <Link className="text-link small" to={`/inventory/suppliers?link=${i.ingredientId}`}>
                        거래처 연결하기 →
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        {/* 3. 설정 (접어 둠) */}
        <button type="button" className="text-link small" style={{ marginTop: 8 }} onClick={() => setShowSettings((v) => !v)}>
          {showSettings ? '설정 접기 ▲' : `설정 보기 ▼  (재료 ${status?.ingredients.length ?? 0}개 · 준비됨 ${status?.readyCount ?? 0}개)`}
        </button>
        {showSettings && status && (
          <Settings
            status={status}
            busy={busy}
            onIngredient={(id, next) => void apply(() => autoOrderApi.setIngredient(store.storeId, id, next))}
            onLeadTime={(supplierId, days) => apply(() => autoOrderApi.setLeadTime(store.storeId, supplierId, days), '배송기간을 저장했어요')}
          />
        )}
      </div>
      {confirming && (
        <ConfirmModal
          title={`${confirming.supplierName} 발주서를 확정할까요?`}
          body={`확정하면 품목을 더 바꿀 수 없고, 물건이 오면 입고 처리할 수 있어요. 예상 금액 ${formatWon(confirming.totalAmount)}`}
          confirmLabel="확정"
          onClose={() => setConfirming(null)}
          onConfirm={async () => {
            await purchaseApi.confirmPurchaseOrder(store.storeId, confirming.purchaseOrderId)
            setConfirming(null)
            setToast('발주서를 확정했어요')
            await reload()
          }}
        />
      )}
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}

// 거래처 하나의 자동 초안: 품목(수량·금액)마다 왜 이만큼인지 한 줄, 아래에 합계와 확정
function DraftCard({ draft: { order, plan }, onConfirm }: { draft: Draft; onConfirm: () => void }) {
  const reason = new Map((plan?.items ?? []).map((p) => [p.ingredientId, p]))
  return (
    <section className="card">
      <div className="inline">
        <h3 className="grow" style={{ margin: 0 }}>
          {order.supplierName}
        </h3>
        <span className="muted small">
          #{order.purchaseOrderId}
          {plan && ` · ${formatDateTime(plan.computedAt)} 계산`}
        </span>
      </div>
      <ul className="ledger">
        {order.items.map((it) => {
          const p = reason.get(it.ingredientId)
          return (
            <li key={it.purchaseOrderItemId} className="ledger-entry">
              <div className="ledger-main">
                <b className="grow">{it.ingredientName}</b>
                <span>
                  {it.packName} {it.packCount}개
                </span>
                <b style={{ minWidth: 96, textAlign: 'right' }}>{formatWon(it.lineAmount)}</b>
              </div>
              {p && (
                <div className="ledger-sub muted">
                  재고 {formatQty(p.stock, p.unit)} / 안전재고 {formatQty(p.safetyStock, p.unit)}
                  {p.incoming > 0 && ` · 오는 중 ${formatQty(p.incoming, p.unit)}`} · 앞으로 {p.horizonDays}일 {formatQty(p.forecastTotal, p.unit)} 쓸 것
                  같아요 ({p.method === 'model' ? '가게 예측 모델' : '최근 14일 평균'})
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <div className="soft-row" style={{ marginTop: 12 }}>
        <div>
          <b>합계 {formatWon(order.totalAmount)}</b>
          <p className="muted">입고 예정 {order.expectedDate ? formatYmd(order.expectedDate) : '미정 (배송기간을 넣으면 정해져요)'}</p>
        </div>
        <div className="inline">
          <Link className="text-link small" to={`/inventory/orders?id=${order.purchaseOrderId}`}>
            수량 고치기
          </Link>
          <Button onClick={onConfirm}>확정</Button>
        </div>
      </div>
    </section>
  )
}

function Settings({
  status,
  busy,
  onIngredient,
  onLeadTime,
}: {
  status: AutoOrderStatus
  busy: boolean
  onIngredient: (ingredientId: number, next: boolean | null) => void
  onLeadTime: (supplierId: number, days: number | null) => Promise<void>
}) {
  const [filter, setFilter] = useState<TableFilter>('PROBLEM')
  const [leadDraft, setLeadDraft] = useState<Record<number, string>>({})
  const [showHow, setShowHow] = useState(false)

  const suppliers = useMemo(() => {
    const map = new Map<number, { supplierId: number; name: string; leadTimeDays: number | null; count: number }>()
    for (const i of status.ingredients) {
      if (i.supplierId == null || !i.autoOrder) continue
      const cur = map.get(i.supplierId)
      if (cur) cur.count += 1
      else map.set(i.supplierId, { supplierId: i.supplierId, name: i.supplierName ?? '', leadTimeDays: i.leadTimeDays, count: 1 })
    }
    return [...map.values()]
  }, [status])

  const rows = filter === 'ALL' ? status.ingredients : status.ingredients.filter((i) => i.autoOrder && i.problems.length > 0)

  return (
    <div className="row" style={{ alignItems: 'flex-start' }}>
      <section className="card grow table-card">
        <div className="inline" style={{ padding: '4px 0 8px' }}>
          <b className="grow">재료별 자동 발주</b>
          <FilterChips
            options={[
              { value: 'PROBLEM', label: `준비 안 된 재료 ${status.problemCount}` },
              { value: 'ALL', label: `전체 ${status.ingredients.length}` },
            ]}
            value={filter}
            onChange={setFilter}
          />
        </div>
        {rows.length === 0 ? (
          <p className="muted">모든 재료가 준비됐어요</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>재료</th>
                <th>자동 발주</th>
                <th>재고 / 안전재고</th>
                <th>기본 거래처</th>
                <th>상태</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((i) => (
                <IngredientRow key={i.ingredientId} item={i} disabled={busy} onToggle={(next) => onIngredient(i.ingredientId, next)} />
              ))}
            </tbody>
          </table>
        )}
      </section>
      <aside className="col w-360">
        <section className="card">
          <h3>거래처 배송기간</h3>
          <p className="muted">입고 예정일 = 오늘 + 배송기간. 비워 둬도 돼요</p>
          {suppliers.length === 0 && <p className="muted">자동 발주 재료에 기본 거래처를 연결하면 여기 나와요</p>}
          {suppliers.map((s) => (
            <div key={s.supplierId} className="inline">
              <span className="grow">
                <b>{s.name}</b> <span className="muted">재료 {s.count}개</span>
              </span>
              <input
                className="input"
                style={{ width: 64 }}
                inputMode="numeric"
                aria-label={`${s.name} 배송기간(일)`}
                value={leadDraft[s.supplierId] ?? (s.leadTimeDays == null ? '' : String(s.leadTimeDays))}
                onChange={(e) => setLeadDraft((d) => ({ ...d, [s.supplierId]: e.target.value.replace(/\D/g, '') }))}
              />
              <span className="muted">일</span>
              <Button
                variant="secondary"
                disabled={busy || leadDraft[s.supplierId] === undefined}
                onClick={() => {
                  const v = leadDraft[s.supplierId]
                  void onLeadTime(s.supplierId, v === '' ? null : Number(v)).then(() =>
                    setLeadDraft((d) => {
                      const next = { ...d }
                      delete next[s.supplierId]
                      return next
                    }),
                  )
                }}
              >
                저장
              </Button>
            </div>
          ))}
        </section>
        <section className="card">
          <button type="button" className="text-link small" onClick={() => setShowHow((v) => !v)}>
            발주량은 어떻게 정하나요? {showHow ? '▲' : '▼'}
          </button>
          {showHow && (
            <dl className="kv">
              <dt>언제</dt>
              <dd>재고 + 오고 있는 양이 안전재고 밑으로 내려갈 때</dd>
              <dt>얼마나</dt>
              <dd>N일 예상 사용량 + 안전재고 − (재고 + 오고 있는 양), 포장 단위로 올림</dd>
              <dt>N</dt>
              <dd>입고 3번 전에는 마지막 입고부터 지금까지, 그 뒤엔 평소 입고 간격 (3~30일)</dd>
              <dt>예측</dt>
              <dd>기록 8주부터 가게 모델(요일·공휴일 반영), 그 전엔 최근 14일 평균</dd>
            </dl>
          )}
        </section>
      </aside>
    </div>
  )
}

function IngredientRow({ item: i, disabled, onToggle }: { item: AutoOrderIngredient; disabled: boolean; onToggle: (next: boolean | null) => void }) {
  return (
    <tr className={i.autoOrder ? '' : 'is-off'}>
      <td>
        <b>{i.name}</b>
        {!i.inRecipe && <p className="muted">레시피에 없음</p>}
      </td>
      <td>
        <div className="inline">
          <Toggle label={`${i.name} 자동 발주`} checked={i.autoOrder} disabled={disabled} onChange={(next) => onToggle(next)} />
          {i.autoOrderSet != null && (
            <button type="button" className="text-link" disabled={disabled} onClick={() => onToggle(null)}>
              기본으로
            </button>
          )}
        </div>
      </td>
      <td>
        {formatQty(i.stock, i.unit)} / {formatQty(i.safetyStock, i.unit)}
        {i.incoming > 0 && <p className="muted">오는 중 {formatQty(i.incoming, i.unit)}</p>}
      </td>
      <td className={i.supplierName ? '' : 'muted'}>{i.supplierName ?? '없음'}</td>
      <td>
        {!i.autoOrder ? (
          <Pill tone="gray">꺼짐</Pill>
        ) : i.problems.length > 0 ? (
          <div className="inline">
            {i.problems.includes('SAFETY_STOCK_ZERO') && <Pill tone="red">안전재고 0</Pill>}
            {i.problems.includes('NO_DEFAULT_SUPPLIER') && <Pill tone="red">기본 거래처 없음</Pill>}
          </div>
        ) : i.belowSafety ? (
          <Pill tone="orange">안전재고 밑</Pill>
        ) : (
          <Pill tone="green">준비됨</Pill>
        )}
      </td>
    </tr>
  )
}
