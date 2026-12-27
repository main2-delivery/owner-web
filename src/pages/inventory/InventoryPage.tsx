import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import Modal from '../../components/common/Modal'
import TextField from '../../components/common/TextField'
import Toast from '../../components/common/Toast'
import { stockLevel, useInventory } from '../../hooks/inventory/useInventory'
import { SUPPLIER } from '../../mocks/inventory'
import { formatKoreanDate, formatQty } from '../../utils/format'
import { apiErrorMessage } from '../../utils/apiError'
import { ConfirmModal } from './shared'
import { useSubmit } from './useSubmit'
import InboundModal from './InboundModal'
import { purchaseApi } from '../../api/inventory/purchaseApi'
import { inventoryApi } from '../../api/inventory/inventoryApi'
import { autoOrderApi } from '../../api/inventory/autoOrderApi'
import { useSuppliers } from '../../hooks/inventory/useSuppliers'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import type {
  CustomColumn,
  CustomColumnType,
  CustomUnit,
  CustomValue,
  CustomValuesRequest,
  Ingredient,
  IngredientUnit,
  StockLevel,
} from '../../types/inventory'

const LEVEL_PILL: Record<StockLevel, { tone: 'green' | 'yellow' | 'red'; label: string }> = {
  ENOUGH: { tone: 'green', label: '충분' },
  LOW: { tone: 'yellow', label: '주의' },
  SHORT: { tone: 'red', label: '부족' },
}

const UNITS: IngredientUnit[] = ['g', 'ml', '개']
const COLUMN_TYPES: { value: CustomColumnType; label: string }[] = [
  { value: 'TEXT', label: '글자' },
  { value: 'NUMBER', label: '숫자' },
  { value: 'DATE', label: '날짜' },
]
// 입고 예정 = 확정됐거나 일부만 받은 발주서
interface Expected {
  count: number
  next: string // 가장 가까운 예정일 · 거래처
}

// 표 칸에 보일 항목 값. 숫자는 천 단위 쉼표 (단위는 머리글에 있다)
const showValue = (c: CustomColumn, v: CustomValue | undefined) => {
  if (v == null || v === '') return '—'
  if (c.type === 'NUMBER') return Number(v).toLocaleString('ko-KR', { maximumFractionDigits: 3 })
  return String(v)
}

// 입력칸 값(글자) ↔ 서버 값. 입력칸은 항목 번호 → 글자, 빈칸은 ''
type CustomDraft = Record<string, string>
const toDraft = (columns: CustomColumn[], values?: Record<string, CustomValue>): CustomDraft =>
  Object.fromEntries(columns.map((c) => [String(c.customColumnId), values?.[c.customColumnId] == null ? '' : String(values[c.customColumnId])]))
// 빈칸은 null(지우기). 숫자도 글자로 보낸다 (서버가 소수 자릿수를 그대로 검사하도록)
const toRequest = (draft: CustomDraft): CustomValuesRequest =>
  Object.fromEntries(Object.entries(draft).map(([id, v]) => [id, v.trim() === '' ? null : v.trim()]))

// OWN-21: 재고 현황. 재료 목록·등록·수정·삭제와 추가 항목(칸·값)은 store-server 와 연동 (DUDU-36, 52).
// 주문을 접수하면 레시피(레시피 화면)대로 서버에서 자동 차감한다
export default function InventoryPage() {
  const inv = useInventory()
  const { source, ingredients, lowStock, customColumns, recipe, byId, inbound, canChangeStock } = inv
  const [inboundId, setInboundId] = useState<number | null>(null)
  const [amount, setAmount] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<Ingredient | null>(null)
  const [deleting, setDeleting] = useState<Ingredient | null>(null)
  const [showColumns, setShowColumns] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  // 서버 입고 모달: 열린 상태면 처음 줄에 넣을 재료 번호 (없으면 0)
  const [apiInbound, setApiInbound] = useState<number | null>(null)
  const [expected, setExpected] = useState<Expected | null>(null)
  // 오늘 주문 차감 (재료가 빠진 주문 수, 재료별 쓴 양) · 재료별 기본 거래처 이름
  const [today, setToday] = useState<{
    orderCount: number
    used: Record<string, number>
  } | null>(null)
  const [supplierOf, setSupplierOf] = useState<Record<number, string>>({})

  const target = inboundId != null ? byId(inboundId) : undefined
  const parsed = Number(amount)
  const isApi = source === 'api'
  const { store } = useCurrentStore()
  const { suppliers } = useSuppliers(isApi)
  const canInbound = isApi || canChangeStock
  const openInbound = (id?: number) => (isApi ? setApiInbound(id ?? 0) : setInboundId(id ?? ingredients[0]?.id ?? null))

  useEffect(() => {
    if (!isApi) return
    let alive = true
    Promise.all((['CONFIRMED', 'PARTIALLY_RECEIVED'] as const).map((status) => purchaseApi.getPurchaseOrders(store.storeId, { status }, undefined, 100)))
      .then((pages) => {
        if (!alive) return
        const orders = pages.flatMap((p) => p.items)
        const dated = orders.filter((o) => o.expectedDate).sort((a, b) => a.expectedDate!.localeCompare(b.expectedDate!))
        const first = dated[0] ?? orders[0]
        setExpected({
          count: orders.length,
          next: first ? `${first.expectedDate ? formatKoreanDate(first.expectedDate) : '날짜 미정'} · ${first.supplierName}` : '없어요',
        })
      })
      .catch(() => alive && setExpected(null))
    return () => {
      alive = false
    }
  }, [isApi, store.storeId, toast])

  useEffect(() => {
    if (!isApi) return
    let alive = true
    inventoryApi
      .getTodayUsage(store.storeId)
      .then((t) => alive && setToday(t))
      .catch(() => alive && setToday(null))
    autoOrderApi
      .getStatus(store.storeId)
      .then((s) => alive && setSupplierOf(Object.fromEntries(s.ingredients.filter((i) => i.supplierName).map((i) => [i.ingredientId, i.supplierName!]))))
      .catch(() => alive && setSupplierOf({}))
    return () => {
      alive = false
    }
  }, [isApi, store.storeId, toast])

  // 표에서 칸 하나 값만 바꾼다 (이름·안전 재고는 그대로 보냄. 서버는 보낸 칸만 바꾼다)
  const saveCell = async (i: Ingredient, c: CustomColumn, value: string) => {
    try {
      await inv.updateIngredient(i.id, {
        name: i.name,
        safetyStock: i.safetyStock,
        customValues: toRequest({ [c.customColumnId]: value }),
      })
    } catch (e) {
      setToast(apiErrorMessage(e, `${c.label}을(를) 저장하지 못했어요`))
    }
  }

  const header = (
    <PageHeader title="재고 관리" description="주문을 접수하면 레시피대로 재료가 자동으로 줄어들어요">
      {(isApi || source === 'mock') && (
        <>
          <Button
            variant="secondary"
            onClick={() => setShowCreate(true)}
            disabled={!isApi}
            title={isApi ? undefined : 'store-server 에 연결되면 등록할 수 있어요'}
          >
            ＋ 재료 등록
          </Button>
          <Button onClick={() => openInbound()} disabled={!canInbound || ingredients.length === 0}>
            ＋ 입고 등록
          </Button>
        </>
      )}
    </PageHeader>
  )

  if (source === 'loading')
    return (
      <div className="page">
        {header}
        <p className="muted">재고를 불러오는 중이에요</p>
      </div>
    )
  if (source === 'not-subscribed')
    return (
      <div className="page">
        {header}
        <SubscribeCard onSubscribe={inv.subscribe} />
      </div>
    )
  if (source === 'error')
    return (
      <div className="page">
        {header}
        <section className="card">
          <p>{inv.error}</p>
          <Button variant="secondary" onClick={() => void inv.reload()}>
            다시 불러오기
          </Button>
        </section>
      </div>
    )

  return (
    <div className="page">
      {header}
      {source === 'mock' && <p className="muted">store-server 에 연결하지 못해 목업 재고를 보여 주고 있어요</p>}
      <div className="kpis cols-3">
        <section className="card kpi">
          <span className="muted strong">부족한 재료</span>
          <strong className={lowStock.length ? 'text-danger' : ''}>{lowStock.length}개</strong>
          <span className="muted">{lowStock.map((i) => i.name).join(' · ') || '없어요'}</span>
        </section>
        <section className="card kpi">
          <span className="muted strong">오늘 자동 차감</span>
          <strong>{isApi ? (today ? `주문 ${today.orderCount}건` : '—') : '48회'}</strong>
          <span className="muted">{isApi ? (today ? '레시피대로 재료가 빠졌어요 · 아래 "오늘 사용"' : '불러오지 못했어요') : '주문 27건 기준'}</span>
        </section>
        <section className="card kpi">
          <span className="muted strong">입고 예정</span>
          <strong>{isApi ? (expected ? `${expected.count}건` : '—') : '1건'}</strong>
          <span className="muted">{isApi ? (expected?.next ?? '발주서를 불러오지 못했어요') : `${SUPPLIER.arrival} · ${SUPPLIER.name}`}</span>
        </section>
      </div>
      <div className="row grow-y">
        <section className="card grow table-card" style={{ overflowX: 'auto' }}>
          {isApi && ingredients.length > 0 && (
            <div className="inline" style={{ padding: '10px 0 4px' }}>
              <span className="muted grow">
                재료 {ingredients.length}개{customColumns.length > 0 && ' · 추가한 칸은 눌러서 바로 고칠 수 있어요'}
              </span>
              <button type="button" className="text-link small" onClick={() => setShowColumns(true)}>
                ⚙ 칸 설정
              </button>
            </div>
          )}
          {ingredients.length === 0 ? (
            <div className="empty">
              <strong>아직 등록한 재료가 없어요</strong>
              <p className="muted">주요 재료만 등록해도 돼요. 위의 ＋ 재료 등록을 눌러 시작해 보세요</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>재료</th>
                  <th>현재 재고</th>
                  <th>안전 재고</th>
                  <th>오늘 사용</th>
                  {isApi && <th>기본 거래처</th>}
                  {/* 점주가 추가한 칸 (서버 ingredient 표의 cf_{id} 컬럼). 값은 칸을 눌러 바로 고친다 */}
                  {isApi &&
                    customColumns.map((c) => (
                      <th key={c.customColumnId} title={COLUMN_TYPES.find((t) => t.value === c.type)?.label}>
                        {c.label}
                        {c.unitLabel ? ` (${c.unitLabel})` : ''}
                      </th>
                    ))}
                  <th>상태</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {ingredients.map((i) => {
                  const level = LEVEL_PILL[stockLevel(i)]
                  return (
                    <tr key={i.id}>
                      <td>
                        <b>{i.name}</b>
                      </td>
                      <td className={level.tone === 'red' ? 'text-danger strong' : 'strong'}>{formatQty(i.stock, i.unit)}</td>
                      <td className="muted">{formatQty(i.safetyStock, i.unit)}</td>
                      <td className="muted">{isApi ? (today?.used[i.id] ? formatQty(today.used[i.id], i.unit) : '—') : formatQty(i.usedToday, i.unit)}</td>
                      {isApi && <td className="muted">{supplierOf[i.id] ?? '—'}</td>}
                      {isApi &&
                        customColumns.map((c) => (
                          <EditableCell key={c.customColumnId} column={c} value={i.customValues?.[c.customColumnId]} onSave={(v) => saveCell(i, c, v)} />
                        ))}
                      <td>
                        <Pill tone={level.tone}>{level.label}</Pill>
                      </td>
                      <td>
                        <button type="button" className="text-link" onClick={() => openInbound(i.id)} disabled={!canInbound}>
                          입고
                        </button>
                        {isApi && (
                          <>
                            {' · '}
                            <button type="button" className="text-link" onClick={() => setEditing(i)}>
                              수정
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>
        <aside className="col w-340">
          {isApi ? (
            <section className="card">
              <h3>레시피</h3>
              <p className="muted">
                메뉴마다 쓰는 재료와 양을 적어 두면, 주문을 접수할 때 그만큼 재고가 자동으로 빠져요. 빠진 기록은 재고 원장에서 "주문 차감"으로 볼 수 있어요.
              </p>
              <Link className="text-link" to="/inventory/recipes">
                레시피 관리 →
              </Link>
            </section>
          ) : (
            <section className="card">
              <h3>레시피 · {recipe.menuName}</h3>
              {recipe.items.map((it) => (
                <div key={it.ingredientId} className="soft-row">
                  <span>{byId(it.ingredientId)?.name}</span>
                  <b>
                    {it.amount}
                    {it.unit}
                  </b>
                </div>
              ))}
              <p className="muted">주문 1건 접수 → 위 재료가 수량만큼 자동 차감돼요. 거절·취소되면 다시 돌려놓아요.</p>
            </section>
          )}
        </aside>
      </div>
      {target && (
        <Modal width={440}>
          <h3 className="modal-title">입고 등록</h3>
          <label className="field">
            <span>재료</span>
            <select className="input" value={target.id} onChange={(e) => setInboundId(Number(e.target.value))}>
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} (현재 {formatQty(i.stock, i.unit)})
                </option>
              ))}
            </select>
          </label>
          <TextField
            label="입고 수량"
            suffix={target.unit}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
            autoFocus
          />
          <div className="modal-footer">
            <Button
              variant="secondary"
              onClick={() => {
                setInboundId(null)
                setAmount('')
              }}
            >
              취소
            </Button>
            <Button
              disabled={!(parsed > 0)}
              onClick={() => {
                inbound(target.id, parsed)
                setToast(`${target.name} ${formatQty(parsed, target.unit)} 입고했어요`)
                setInboundId(null)
                setAmount('')
              }}
            >
              입고
            </Button>
          </div>
        </Modal>
      )}
      {apiInbound != null && (
        <InboundModal
          ingredients={ingredients}
          suppliers={suppliers}
          initialIngredientId={apiInbound || undefined}
          onClose={() => setApiInbound(null)}
          onSubmit={async (req, requestId) => {
            const saved = await purchaseApi.createInbound(store.storeId, req, requestId)
            await inv.refresh()
            setApiInbound(null)
            setToast(`${saved.items.length}개 품목을 입고했어요 · 합계 ${saved.totalAmount.toLocaleString('ko-KR')}원`)
          }}
        />
      )}
      {showCreate && (
        <CreateIngredientModal
          columns={isApi ? customColumns : []}
          onClose={() => setShowCreate(false)}
          onSubmit={async (req) => {
            await inv.createIngredient(req)
            setShowCreate(false)
            setToast(`${req.name}을(를) 등록했어요`)
          }}
        />
      )}
      {editing && (
        <EditIngredientModal
          ingredient={editing}
          columns={customColumns}
          onClose={() => setEditing(null)}
          onDelete={() => {
            setDeleting(editing)
            setEditing(null)
          }}
          onSubmit={async (req) => {
            await inv.updateIngredient(editing.id, req)
            setEditing(null)
            setToast(`${req.name}을(를) 수정했어요`)
          }}
        />
      )}
      {deleting && (
        <ConfirmModal
          title={`${deleting.name}을(를) 삭제할까요?`}
          body={`재고 목록에서 빠져요. 지금까지의 기록은 남고, 같은 이름으로 다시 등록할 수 있어요.${isApi ? ' 레시피에서 쓰는 재료는 레시피에서 먼저 빼야 삭제돼요.' : ''}`}
          confirmLabel="삭제"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await inv.deleteIngredient(deleting.id)
            setDeleting(null)
            setToast(`${deleting.name}을(를) 삭제했어요`)
          }}
        />
      )}
      {showColumns && (
        <ColumnSettingsModal
          columns={customColumns}
          units={inv.customUnits}
          onClose={() => setShowColumns(false)}
          onCreate={async (req) => {
            await inv.createCustomColumn(req)
            setToast(`'${req.label}' 칸을 추가했어요`)
          }}
          onDelete={async (c) => {
            await inv.deleteCustomColumn(c.customColumnId)
            setToast(`'${c.label}' 칸을 지웠어요`)
          }}
        />
      )}
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}

// 매장 관리에 가입하지 않은 가게: 가입하면 store-server 가 이 가게 전용 데이터 공간(스키마)을 만든다
function SubscribeCard({ onSubscribe }: { onSubscribe: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <section className="card">
      <h3>매장 관리 시작하기</h3>
      <p className="muted">재고 관리는 매장 관리 시스템에 가입한 가게에서 쓸 수 있어요. 가입하면 이 가게 전용 재고 공간이 만들어져요.</p>
      {error && <p className="error-text">{error}</p>}
      <Button
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          setError(null)
          try {
            await onSubscribe()
          } catch (e) {
            setError(apiErrorMessage(e, '가입하지 못했어요. 잠시 후 다시 시도해 주세요'))
            setBusy(false)
          }
        }}
      >
        {busy ? '가입하는 중…' : '매장 관리 가입하기'}
      </Button>
    </section>
  )
}

interface CreateProps {
  columns: CustomColumn[]
  onClose: () => void
  onSubmit: (req: { name: string; unit: IngredientUnit; stock: number; safetyStock: number; customValues?: CustomValuesRequest }) => Promise<void>
}

// 추가 항목 입력칸: 글자(255자) · 숫자(소수 3자리, 단위 표시) · 날짜. 값 검사는 서버가 다시 한다
function CustomFields({ columns, draft, onChange }: { columns: CustomColumn[]; draft: CustomDraft; onChange: (d: CustomDraft) => void }) {
  if (columns.length === 0) return null
  const set = (id: number, v: string) => onChange({ ...draft, [id]: v })
  return (
    <>
      <p className="muted strong">추가 항목 (비워 둬도 돼요)</p>
      {columns.map((c) => {
        const id = String(c.customColumnId)
        if (c.type === 'DATE')
          return <TextField key={id} label={c.label} type="date" value={draft[id] ?? ''} onChange={(e) => set(c.customColumnId, e.target.value)} />
        if (c.type === 'NUMBER')
          return (
            <TextField
              key={id}
              label={c.label}
              suffix={c.unitLabel ?? undefined}
              inputMode="decimal"
              value={draft[id] ?? ''}
              onChange={(e) => set(c.customColumnId, e.target.value.replace(/[^\d.-]/g, ''))}
            />
          )
        return <TextField key={id} label={c.label} maxLength={255} value={draft[id] ?? ''} onChange={(e) => set(c.customColumnId, e.target.value)} />
      })}
    </>
  )
}

// 재료 등록. 수량은 단위 기준 정수 (1.5kg → 1500g)
function CreateIngredientModal({ columns, onClose, onSubmit }: CreateProps) {
  const [custom, setCustom] = useState<CustomDraft>(() => toDraft(columns))
  const [name, setName] = useState('')
  const [unit, setUnit] = useState<IngredientUnit>('g')
  const [stock, setStock] = useState('')
  const [safety, setSafety] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const digits = (v: string) => v.replace(/[^\d]/g, '')
  const valid = name.trim() !== '' && name.trim().length <= 50 && stock !== '' && safety !== ''

  return (
    <Modal width={440}>
      <h3 className="modal-title">재료 등록</h3>
      <TextField label="재료 이름" value={name} maxLength={50} placeholder="떡볶이 떡" onChange={(e) => setName(e.target.value)} autoFocus />
      <label className="field">
        <span>단위</span>
        <select className="input" value={unit} onChange={(e) => setUnit(e.target.value as IngredientUnit)}>
          {UNITS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </label>
      <TextField label="지금 수량" suffix={unit} inputMode="numeric" placeholder="1500" value={stock} onChange={(e) => setStock(digits(e.target.value))} />
      <TextField
        label="안전 재고"
        suffix={unit}
        inputMode="numeric"
        placeholder="이 아래로 내려가면 부족 표시"
        value={safety}
        onChange={(e) => setSafety(digits(e.target.value))}
      />
      <p className="muted">kg·L 대신 g·ml 로 적어 주세요 (1.5kg → 1500g)</p>
      <CustomFields columns={columns} draft={custom} onChange={setCustom} />
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button
          disabled={!valid || busy}
          onClick={async () => {
            setBusy(true)
            setError(null)
            try {
              await onSubmit({
                name: name.trim(),
                unit,
                stock: Number(stock),
                safetyStock: Number(safety),
                ...(columns.length > 0 && { customValues: toRequest(custom) }),
              })
            } catch (e) {
              setError(apiErrorMessage(e, '등록하지 못했어요. 잠시 후 다시 시도해 주세요'))
              setBusy(false)
            }
          }}
        >
          {busy ? '등록 중…' : '등록'}
        </Button>
      </div>
    </Modal>
  )
}

// 재료 수정: 이름·안전 재고·추가 항목 값 (단위·수량은 서버에서 바꾸지 않는다)
function EditIngredientModal({
  ingredient,
  columns,
  onClose,
  onDelete,
  onSubmit,
}: {
  ingredient: Ingredient
  columns: CustomColumn[]
  onClose: () => void
  onDelete: () => void
  onSubmit: (req: { name: string; safetyStock: number; customValues?: CustomValuesRequest }) => Promise<void>
}) {
  const [name, setName] = useState(ingredient.name)
  const [custom, setCustom] = useState<CustomDraft>(() => toDraft(columns, ingredient.customValues))
  const [safety, setSafety] = useState(String(ingredient.safetyStock))
  const { busy, error, run } = useSubmit()
  const valid = name.trim() !== '' && safety !== ''
  return (
    <Modal width={440}>
      <h3 className="modal-title">재료 수정</h3>
      <TextField label="재료 이름" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} autoFocus />
      <TextField
        label="안전 재고"
        suffix={ingredient.unit}
        inputMode="numeric"
        value={safety}
        onChange={(e) => setSafety(e.target.value.replace(/[^\d]/g, ''))}
      />
      <p className="muted">
        단위({ingredient.unit})는 바꿀 수 없어요. 지금 수량(
        {formatQty(ingredient.stock, ingredient.unit)})은 입고·실사 보정으로 바뀌어요.
      </p>
      <CustomFields columns={columns} draft={custom} onChange={setCustom} />
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <button type="button" className="text-link small text-danger" style={{ marginRight: 'auto' }} onClick={onDelete} disabled={busy}>
          재료 삭제
        </button>
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button
          disabled={!valid || busy}
          onClick={() =>
            run(
              () =>
                onSubmit({
                  name: name.trim(),
                  safetyStock: Number(safety),
                  ...(columns.length > 0 && {
                    customValues: toRequest(custom),
                  }),
                }),
              '수정하지 못했어요. 잠시 후 다시 시도해 주세요',
            )
          }
        >
          {busy ? '저장 중…' : '저장'}
        </Button>
      </div>
    </Modal>
  )
}

// 표 칸 하나: 누르면 입력칸, Enter·바깥 누르면 저장, Esc 는 취소
function EditableCell({ column: c, value, onSave }: { column: CustomColumn; value: CustomValue | undefined; onSave: (v: string) => Promise<void> }) {
  const [draft, setDraft] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const current = value == null ? '' : String(value)
  const commit = async () => {
    if (draft == null) return
    if (draft.trim() === current) {
      setDraft(null)
      return
    }
    setSaving(true)
    await onSave(draft)
    setSaving(false)
    setDraft(null)
  }
  if (draft == null)
    return (
      <td className={c.type === 'NUMBER' ? 'num' : undefined}>
        <button type="button" aria-label={`${c.label} ${showValue(c, value)}, 눌러서 고치기`} onClick={() => setDraft(current)} style={CELL_BUTTON}>
          {showValue(c, value)}
        </button>
      </td>
    )
  return (
    <td>
      <input
        className="input"
        style={{ height: 34, minWidth: c.type === 'DATE' ? 150 : 100 }}
        autoFocus
        disabled={saving}
        type={c.type === 'DATE' ? 'date' : 'text'}
        inputMode={c.type === 'NUMBER' ? 'decimal' : undefined}
        maxLength={c.type === 'TEXT' ? 255 : undefined}
        aria-label={c.label}
        value={draft}
        onChange={(e) => setDraft(c.type === 'NUMBER' ? e.target.value.replace(/[^\d.-]/g, '') : e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void commit()
          if (e.key === 'Escape') setDraft(null)
        }}
      />
    </td>
  )
}

const CELL_BUTTON = {
  border: 'none',
  background: 'none',
  padding: '4px 6px',
  margin: '-4px -6px',
  font: 'inherit',
  color: 'inherit',
  cursor: 'text',
  borderRadius: 6,
  minWidth: 48,
  textAlign: 'inherit',
} as const

// 칸 설정: 지금 칸 목록(종류·단위, 지우기) + 새 칸 만들기. 칸은 모든 재료에 생기고, 값은 표에서 바로 적는다
function ColumnSettingsModal({
  columns,
  units,
  onClose,
  onCreate,
  onDelete,
}: {
  columns: CustomColumn[]
  units: CustomUnit[]
  onClose: () => void
  onCreate: (req: { label: string; type: CustomColumnType; unit: string | null }) => Promise<void>
  onDelete: (c: CustomColumn) => Promise<void>
}) {
  const [label, setLabel] = useState('')
  const [type, setType] = useState<CustomColumnType>('TEXT')
  const [unit, setUnit] = useState('')
  const [confirmId, setConfirmId] = useState<number | null>(null)
  // useSubmit 은 성공하면 창이 닫힌다고 보고 버튼을 계속 막아 둔다. 이 창은 열린 채로 여러 번 쓰므로 따로 푼다
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(apiErrorMessage(e, fallback))
    } finally {
      setBusy(false)
    }
  }
  const full = columns.length >= 20
  return (
    <Modal width={480}>
      <h3 className="modal-title">재료 표 칸 설정</h3>
      <p className="muted">유통기한·원산지처럼 재료마다 적어 두고 싶은 걸 칸으로 더해요. 모든 재료에 칸이 생기고, 값은 표에서 칸을 눌러 바로 적어요.</p>
      {columns.length > 0 && (
        <ul className="ledger">
          {columns.map((c) => (
            <li key={c.customColumnId} className="ledger-entry">
              <div className="ledger-main">
                <b className="grow">{c.label}</b>
                <span className="muted">
                  {COLUMN_TYPES.find((t) => t.value === c.type)?.label}
                  {c.unitLabel ? ` · ${c.unitLabel}` : ''}
                </span>
                {confirmId === c.customColumnId ? (
                  <span className="inline">
                    <span className="text-danger small">값도 모두 지워져요</span>
                    <button
                      type="button"
                      className="text-link small text-danger"
                      disabled={busy}
                      onClick={() => run(() => onDelete(c).then(() => setConfirmId(null)), '지우지 못했어요')}
                    >
                      지우기
                    </button>
                    <button type="button" className="text-link small" onClick={() => setConfirmId(null)}>
                      그대로 두기
                    </button>
                  </span>
                ) : (
                  <button type="button" className="text-link small" onClick={() => setConfirmId(c.customColumnId)}>
                    지우기
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="muted strong" style={{ marginTop: 12 }}>
        새 칸 {full && '(최대 20개라 더 못 만들어요)'}
      </p>
      <div className="inline">
        <input
          className="input grow"
          style={{ minWidth: 0, flex: 1 }}
          value={label}
          maxLength={30}
          placeholder="칸 이름 (예: 원산지)"
          aria-label="칸 이름"
          disabled={full}
          onChange={(e) => setLabel(e.target.value)}
        />
        <select
          className="input"
          style={{ width: 96 }}
          value={type}
          aria-label="종류"
          disabled={full}
          onChange={(e) => {
            setType(e.target.value as CustomColumnType)
            setUnit('')
          }}
        >
          {COLUMN_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
        {type === 'NUMBER' && (
          <select className="input" style={{ width: 110 }} value={unit} aria-label="단위" onChange={(e) => setUnit(e.target.value)}>
            <option value="">단위 없음</option>
            {units.map((u) => (
              <option key={u.code} value={u.code}>
                {u.label}
              </option>
            ))}
          </select>
        )}
        <Button
          variant="secondary"
          disabled={full || label.trim() === '' || busy}
          onClick={() =>
            run(
              () =>
                onCreate({
                  label: label.trim(),
                  type,
                  unit: type === 'NUMBER' && unit ? unit : null,
                }).then(() => setLabel('')),
              '칸을 추가하지 못했어요. 잠시 후 다시 시도해 주세요',
            )
          }
        >
          추가
        </Button>
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button onClick={onClose} disabled={busy}>
          닫기
        </Button>
      </div>
    </Modal>
  )
}
