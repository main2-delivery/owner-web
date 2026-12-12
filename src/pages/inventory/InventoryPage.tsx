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
import type { IngredientUnit, StockLevel } from '../../types/inventory'

const LEVEL_PILL: Record<StockLevel, { tone: 'green' | 'yellow' | 'red'; label: string }> = {
  ENOUGH: { tone: 'green', label: '충분' },
  LOW: { tone: 'yellow', label: '주의' },
  SHORT: { tone: 'red', label: '부족' },
}

const UNITS: IngredientUnit[] = ['g', 'ml', '개']
const NOT_READY = '입고 API 가 store-server 에 아직 없어요'

// OWN-21: 재고 현황. 재료 목록·등록은 store-server 와 연동 (DUDU-36, 52).
// 주문을 접수하면 레시피대로 서버에서 자동 차감한다 (서버 미구현)
export default function InventoryPage() {
  const inv = useInventory()
  const { source, ingredients, recipe, byId, inbound, canChangeStock } = inv
  const [inboundId, setInboundId] = useState<number | null>(null)
  const [amount, setAmount] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])

  const short = ingredients.filter((i) => stockLevel(i) === 'SHORT')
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
          <strong className={short.length ? 'text-danger' : ''}>{short.length}개</strong>
          <span className="muted">{short.map((i) => i.name).join(' · ') || '없어요'}</span>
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
        <section className="card grow table-card">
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
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </section>
        <section className="card w-340">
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
          onClose={() => setShowCreate(false)}
          onSubmit={async (req) => {
            await inv.createIngredient(req)
            setShowCreate(false)
            setToast(`${req.name}을(를) 등록했어요`)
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
  onClose: () => void
  onSubmit: (req: { name: string; unit: IngredientUnit; stock: number; safetyStock: number }) => Promise<void>
}

// 재료 등록. 수량은 단위 기준 정수 (1.5kg → 1500g)
function CreateIngredientModal({ onClose, onSubmit }: CreateProps) {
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
              await onSubmit({ name: name.trim(), unit, stock: Number(stock), safetyStock: Number(safety) })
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
