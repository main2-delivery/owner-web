import { useCallback, useState } from 'react'
import PageHeader from '../../components/common/PageHeader'
import SegmentTabs from '../../components/common/SegmentTabs'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import Modal from '../../components/common/Modal'
import TextField from '../../components/common/TextField'
import Toast from '../../components/common/Toast'
import { INVENTORY_TABS } from '../../constants/sales'
import { stockLevel, useInventory } from '../../hooks/inventory/useInventory'
import { SUPPLIER } from '../../mocks/inventory'
import { formatQty } from '../../utils/format'
import { apiErrorMessage } from '../../utils/apiError'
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
const NOT_READY = '입고 API 가 store-server 에 아직 없어요'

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
// 주문을 접수하면 레시피대로 서버에서 자동 차감한다 (서버 미구현)
export default function InventoryPage() {
  const inv = useInventory()
  const { source, ingredients, lowStock, customColumns, recipe, byId, inbound, canChangeStock } = inv
  const [inboundId, setInboundId] = useState<number | null>(null)
  const [amount, setAmount] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [editing, setEditing] = useState<Ingredient | null>(null)
  const [deleting, setDeleting] = useState<Ingredient | null>(null)
  const [showColumn, setShowColumn] = useState(false)
  const [deletingColumn, setDeletingColumn] = useState<CustomColumn | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const target = inboundId != null ? byId(inboundId) : undefined
  const parsed = Number(amount)
  const isApi = source === 'api'

  const header = (
    <PageHeader title="재고 관리" description="주문을 접수하면 레시피대로 재료가 자동으로 줄어들어요">
      <SegmentTabs items={INVENTORY_TABS} />
      {(isApi || source === 'mock') && (
        <>
          <Button variant="secondary" onClick={() => setShowCreate(true)} disabled={!isApi} title={isApi ? undefined : 'store-server 에 연결되면 등록할 수 있어요'}>
            ＋ 재료 등록
          </Button>
          {isApi && (
            <Button variant="secondary" onClick={() => setShowColumn(true)} disabled={customColumns.length >= 20} title="재료 표에 칸을 더해요 (최대 20개)">
              ＋ 항목 추가
            </Button>
          )}
          <Button
            onClick={() => setInboundId(ingredients[0]?.id ?? null)}
            disabled={!canChangeStock || ingredients.length === 0}
            title={canChangeStock ? undefined : NOT_READY}
          >
            ＋ 입고 등록
          </Button>
        </>
      )}
    </PageHeader>
  )

  if (source === 'loading') return <div className="page">{header}<p className="muted">재고를 불러오는 중이에요</p></div>
  if (source === 'not-subscribed') return <div className="page">{header}<SubscribeCard onSubscribe={inv.subscribe} /></div>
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
          <strong>{isApi ? '—' : '48회'}</strong>
          <span className="muted">{isApi ? '주문 차감 연동 전이에요' : '주문 27건 기준'}</span>
        </section>
        <section className="card kpi">
          <span className="muted strong">입고 예정</span>
          <strong>{isApi ? '—' : '1건'}</strong>
          <span className="muted">{isApi ? '발주 연동 전이에요' : `${SUPPLIER.arrival} · ${SUPPLIER.name}`}</span>
        </section>
      </div>
      <div className="row grow-y">
        <section className="card grow table-card" style={{ overflowX: 'auto' }}>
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
                  {/* 점주가 추가한 항목 = 재료 표의 칸 (서버 ingredient 표의 cf_{id} 컬럼) */}
                  {isApi &&
                    customColumns.map((c) => (
                      <th key={c.customColumnId} title={COLUMN_TYPES.find((t) => t.value === c.type)?.label}>
                        {c.label}
                        {c.unitLabel ? ` (${c.unitLabel})` : ''}{' '}
                        <button type="button" className="text-link muted" aria-label={`${c.label} 항목 삭제`} title="항목 삭제" onClick={() => setDeletingColumn(c)}>
                          ×
                        </button>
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
                      <td className="muted">{isApi ? '—' : formatQty(i.usedToday, i.unit)}</td>
                      {isApi &&
                        customColumns.map((c) => (
                          <td key={c.customColumnId} className={c.type === 'NUMBER' ? 'num' : undefined}>
                            {showValue(c, i.customValues?.[c.customColumnId])}
                          </td>
                        ))}
                      <td>
                        <Pill tone={level.tone}>{level.label}</Pill>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => setInboundId(i.id)}
                          disabled={!canChangeStock}
                          title={canChangeStock ? undefined : NOT_READY}
                        >
                          입고
                        </button>
                        {isApi && (
                          <>
                            {' · '}
                            <button type="button" className="text-link" onClick={() => setEditing(i)}>
                              수정
                            </button>
                            {' · '}
                            <button type="button" className="text-link text-danger" onClick={() => setDeleting(i)}>
                              삭제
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
        <section className="card">
          <h3>레시피 · {recipe.menuName}</h3>
          {isApi && <p className="muted">레시피 API 전이라 예시예요</p>}
          {recipe.items.map((it) => (
            <div key={it.ingredientId} className="soft-row">
              <span>{isApi ? `재료 #${it.ingredientId}` : byId(it.ingredientId)?.name}</span>
              <b>
                {it.amount}
                {it.unit}
              </b>
            </div>
          ))}
          <p className="muted">주문 1건 접수 → 위 재료가 수량만큼 자동 차감돼요. 거절·취소되면 다시 돌려놓아요.</p>
        </section>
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
          <TextField label="입고 수량" suffix={target.unit} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} autoFocus />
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
          body="재고 목록에서 빠져요. 지금까지의 기록은 남고, 같은 이름으로 다시 등록할 수 있어요."
          confirmLabel="삭제"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await inv.deleteIngredient(deleting.id)
            setDeleting(null)
            setToast(`${deleting.name}을(를) 삭제했어요`)
          }}
        />
      )}
      {deletingColumn && (
        <ConfirmModal
          title={`'${deletingColumn.label}' 항목을 삭제할까요?`}
          body="재료 표에서 이 칸이 빠지고, 재료마다 적어 둔 값도 모두 지워져요. 되돌릴 수 없어요."
          confirmLabel="삭제"
          onClose={() => setDeletingColumn(null)}
          onConfirm={async () => {
            await inv.deleteCustomColumn(deletingColumn.customColumnId)
            setDeletingColumn(null)
            setToast(`'${deletingColumn.label}' 항목을 삭제했어요`)
          }}
        />
      )}
      {showColumn && (
        <CreateColumnModal
          units={inv.customUnits}
          onClose={() => setShowColumn(false)}
          onSubmit={async (req) => {
            await inv.createCustomColumn(req)
            setShowColumn(false)
            setToast(`'${req.label}' 항목을 추가했어요`)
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
  onSubmit: (req: {
    name: string
    unit: IngredientUnit
    stock: number
    safetyStock: number
    customValues?: CustomValuesRequest
  }) => Promise<void>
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
      <TextField label="안전 재고" suffix={unit} inputMode="numeric" placeholder="이 아래로 내려가면 부족 표시" value={safety} onChange={(e) => setSafety(digits(e.target.value))} />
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

// 서버 요청을 보내는 모달 공통: 보내는 동안 버튼을 막고, 실패하면 서버 문구를 보여 준다
function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(apiErrorMessage(e, fallback))
      setBusy(false)
    }
  }
  return { busy, error, run }
}

// 재료 수정: 이름·안전 재고·추가 항목 값 (단위·수량은 서버에서 바꾸지 않는다)
function EditIngredientModal({
  ingredient,
  columns,
  onClose,
  onSubmit,
}: {
  ingredient: Ingredient
  columns: CustomColumn[]
  onClose: () => void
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
      <TextField label="안전 재고" suffix={ingredient.unit} inputMode="numeric" value={safety} onChange={(e) => setSafety(e.target.value.replace(/[^\d]/g, ''))} />
      <p className="muted">
        단위({ingredient.unit})는 바꿀 수 없어요. 지금 수량({formatQty(ingredient.stock, ingredient.unit)})은 입고·실사 보정으로 바뀌어요.
      </p>
      <CustomFields columns={columns} draft={custom} onChange={setCustom} />
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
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
                  ...(columns.length > 0 && { customValues: toRequest(custom) }),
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

function ConfirmModal({
  title,
  body,
  confirmLabel,
  onClose,
  onConfirm,
}: {
  title: string
  body: string
  confirmLabel: string
  onClose: () => void
  onConfirm: () => Promise<void>
}) {
  const { busy, error, run } = useSubmit()
  return (
    <Modal width={420}>
      <h3 className="modal-title">{title}</h3>
      <p className="muted">{body}</p>
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button onClick={() => run(onConfirm, '처리하지 못했어요. 잠시 후 다시 시도해 주세요')} disabled={busy}>
          {busy ? '처리 중…' : confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

// 추가 항목 만들기: 이름(30자) · 종류(글자·숫자·날짜) · 단위(숫자만, 서버 단위 목록)
function CreateColumnModal({
  units,
  onClose,
  onSubmit,
}: {
  units: CustomUnit[]
  onClose: () => void
  onSubmit: (req: { label: string; type: CustomColumnType; unit: string | null }) => Promise<void>
}) {
  const [label, setLabel] = useState('')
  const [type, setType] = useState<CustomColumnType>('TEXT')
  const [unit, setUnit] = useState('')
  const { busy, error, run } = useSubmit()
  return (
    <Modal width={440}>
      <h3 className="modal-title">항목 추가</h3>
      <TextField label="항목 이름" value={label} maxLength={30} placeholder="원산지" onChange={(e) => setLabel(e.target.value)} autoFocus />
      <label className="field">
        <span>종류</span>
        <select
          className="input"
          value={type}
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
      </label>
      {type === 'NUMBER' && (
        <label className="field">
          <span>단위 (선택)</span>
          <select className="input" value={unit} onChange={(e) => setUnit(e.target.value)}>
            <option value="">단위 없음</option>
            {units.map((u) => (
              <option key={u.code} value={u.code}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
      )}
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button
          disabled={label.trim() === '' || busy}
          onClick={() =>
            run(() => onSubmit({ label: label.trim(), type, unit: type === 'NUMBER' && unit ? unit : null }), '항목을 추가하지 못했어요. 잠시 후 다시 시도해 주세요')
          }
        >
          {busy ? '추가 중…' : '추가'}
        </Button>
      </div>
    </Modal>
  )
}
