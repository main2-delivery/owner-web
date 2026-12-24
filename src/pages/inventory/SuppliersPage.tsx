import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import Modal from '../../components/common/Modal'
import TextField from '../../components/common/TextField'
import Toast from '../../components/common/Toast'
import { useInventory } from '../../hooks/inventory/useInventory'
import { useSuppliers } from '../../hooks/inventory/useSuppliers'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { purchaseApi } from '../../api/inventory/purchaseApi'
import { apiErrorMessage } from '../../utils/apiError'
import { formatQty, formatWon } from '../../utils/format'
import { ConfirmModal, ServerOnlyNotice } from './shared'
import { useSubmit } from './useSubmit'
import { digits } from './inventoryFormat'
import type { Ingredient, IngredientSupplier, Supplier, SupplierDetail, SupplierRequest } from '../../types/inventory'

// 거래처 (store-server B2, DUDU-36): 거래처 등록·수정·삭제 + 거래처마다 사는 재료(포장·가격·기본 거래처)
export default function SuppliersPage() {
  const inv = useInventory()
  const isApi = inv.source === 'api'
  const sup = useSuppliers(isApi)
  const { store } = useCurrentStore()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [detail, setDetail] = useState<SupplierDetail | null>(null)
  const [detailError, setDetailError] = useState<string | null>(null)
  const [editing, setEditing] = useState<Supplier | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Supplier | null>(null)
  const [linking, setLinking] = useState<IngredientSupplier | 'new' | null>(null)
  const [unlinking, setUnlinking] = useState<IngredientSupplier | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  // ?link=재료번호 : 자동 발주 화면에서 "거래처 연결하기"로 왔을 때. 거래처를 고르고 연결 창을 연다
  const [params, setParams] = useSearchParams()
  const linkFor = inv.ingredients.find((i) => i.id === Number(params.get('link')))
  const clearLinkFor = () => setParams({}, { replace: true })

  const selected = sup.byId(selectedId) ?? sup.suppliers[0]

  const loadDetail = useCallback(
    async (supplierId: number) => {
      setDetailError(null)
      try {
        setDetail(await purchaseApi.getSupplier(store.storeId, supplierId))
      } catch (e) {
        setDetail(null)
        setDetailError(apiErrorMessage(e, '거래처를 불러오지 못했어요'))
      }
    },
    [store.storeId],
  )

  useEffect(() => {
    if (selected) void loadDetail(selected.supplierId)
    else setDetail(null)
  }, [selected, loadDetail])

  const header = (
    <PageHeader title="거래처" description="재료를 사 오는 곳과, 곳마다 어떤 포장을 얼마에 사는지 적어 두세요">
      {isApi && <Button onClick={() => setEditing('new')}>＋ 거래처 등록</Button>}
    </PageHeader>
  )

  if (!isApi) return <div className="page">{header}<ServerOnlyNotice source={inv.source} error={inv.error} /></div>

  const items = detail?.supplier.supplierId === selected?.supplierId ? (detail?.items ?? []) : []

  return (
    <div className="page">
      {header}
      {linkFor && (
        <section className="soft-row orange">
          <div>
            <b>{linkFor.name}을(를) 어느 거래처에서 사나요?</b>
            <p className="muted">
              {sup.suppliers.length === 0
                ? '먼저 ＋ 거래처 등록으로 거래처를 만들어 주세요'
                : `왼쪽에서 거래처를 고르고 연결하세요. 첫 연결이면 기본 거래처가 돼서 자동 발주에 들어가요${selected ? ` · 지금 고른 곳: ${selected.name}` : ''}`}
            </p>
          </div>
          <div className="inline">
            <button type="button" className="text-link small" onClick={clearLinkFor}>
              닫기
            </button>
            {selected && (
              <Button onClick={() => setLinking('new')} disabled={items.some((l) => l.ingredientId === linkFor.id)}>
                {items.some((l) => l.ingredientId === linkFor.id) ? '이미 연결됐어요' : `${selected.name}에 연결`}
              </Button>
            )}
          </div>
        </section>
      )}
      <div className="row grow-y">
        <section className="card grow table-card">
          {sup.error && <p className="error-text">{sup.error}</p>}
          {!sup.loading && sup.suppliers.length === 0 ? (
            <div className="empty">
              <strong>아직 등록한 거래처가 없어요</strong>
              <p className="muted">＋ 거래처 등록을 눌러 시작해 보세요. 거래처 없이 시장에서 산 것도 입고로 남길 수 있어요</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>거래처</th>
                  <th>전화번호</th>
                  <th>담당자</th>
                  <th>메모</th>
                </tr>
              </thead>
              <tbody>
                {sup.suppliers.map((s) => (
                  <tr
                    key={s.supplierId}
                    className={`clickable${s.supplierId === selected?.supplierId ? ' is-selected' : ''}`}
                    onClick={() => setSelectedId(s.supplierId)}
                  >
                    <td>
                      <b>{s.name}</b>
                    </td>
                    <td className="muted">{s.phone ?? '—'}</td>
                    <td className="muted">{s.managerName ?? '—'}</td>
                    <td className="muted ellipsis">{s.memo ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        {selected && (
          <aside className="col w-380">
            <section className="card">
              <div className="inline">
                <h3 className="grow">{selected.name}</h3>
                <button type="button" className="text-link small" onClick={() => setEditing(selected)}>
                  수정
                </button>
                <button type="button" className="text-link small text-danger" onClick={() => setDeleting(selected)}>
                  삭제
                </button>
              </div>
              <dl className="kv">
                <dt>전화번호</dt>
                <dd>{selected.phone ?? '—'}</dd>
                <dt>담당자</dt>
                <dd>{selected.managerName ?? '—'}</dd>
                <dt>메모</dt>
                <dd>{selected.memo ?? '—'}</dd>
              </dl>
            </section>
            <section className="card grow">
              <div className="inline">
                <h3 className="grow">사는 재료</h3>
                <button type="button" className="text-link small" onClick={() => setLinking('new')} disabled={inv.ingredients.length === 0}>
                  ＋ 재료 연결
                </button>
              </div>
              {detailError && <p className="error-text">{detailError}</p>}
              {items.length === 0 && !detailError && <p className="muted">연결한 재료가 없어요. 재료를 연결해야 이 거래처로 발주서를 만들 수 있어요</p>}
              <ul className="ledger">
                {items.map((l) => (
                  <li key={l.ingredientSupplierId} className="ledger-entry">
                    <div className="ledger-main">
                      <b>{l.ingredientName}</b>
                      {l.isDefault && <Pill tone="orange">기본 거래처</Pill>}
                      <span className="grow" />
                      <b>{formatWon(l.packPrice)}</b>
                    </div>
                    <div className="ledger-sub muted">
                      <span className="grow">
                        {l.packName} 1개 = {formatQty(l.packQty, l.unit)}
                      </span>
                      {!l.isDefault && (
                        <button
                          type="button"
                          className="text-link small"
                          onClick={async () => {
                            try {
                              await purchaseApi.setDefaultLink(store.storeId, l.ingredientSupplierId)
                              await loadDetail(selected.supplierId)
                              setToast(`${l.ingredientName}의 기본 거래처를 ${selected.name}(으)로 바꿨어요`)
                            } catch (e) {
                              setToast(apiErrorMessage(e, '기본 거래처를 바꾸지 못했어요'))
                            }
                          }}
                        >
                          기본으로
                        </button>
                      )}
                      <button type="button" className="text-link small" onClick={() => setLinking(l)}>
                        수정
                      </button>
                      <button type="button" className="text-link small text-danger" onClick={() => setUnlinking(l)}>
                        해제
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        )}
      </div>
      {editing && (
        <SupplierModal
          supplier={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSubmit={async (req) => {
            const saved = editing === 'new' ? await sup.create(req) : await sup.update(editing.supplierId, req)
            setSelectedId(saved.supplierId)
            setEditing(null)
            setToast(`${saved.name}을(를) ${editing === 'new' ? '등록' : '수정'}했어요`)
          }}
        />
      )}
      {deleting && (
        <ConfirmModal
          title={`${deleting.name}을(를) 삭제할까요?`}
          body="거래처 목록에서 빠지고, 이 거래처와 연결한 재료(포장·가격)도 함께 지워져요. 지난 발주서·입고 기록에는 이름이 남아요."
          confirmLabel="삭제"
          onClose={() => setDeleting(null)}
          onConfirm={async () => {
            await sup.remove(deleting.supplierId)
            setSelectedId(null)
            setDeleting(null)
            setToast(`${deleting.name}을(를) 삭제했어요`)
          }}
        />
      )}
      {linking && selected && (
        <LinkModal
          link={linking === 'new' ? null : linking}
          ingredients={inv.ingredients.filter((i) => !items.some((l) => l.ingredientId === i.id))}
          initialIngredientId={linking === 'new' ? linkFor?.id : undefined}
          onClose={() => setLinking(null)}
          onSubmit={async (ingredientId, req) => {
            if (linking === 'new') await purchaseApi.linkSupplier(store.storeId, ingredientId, { ...req, supplierId: selected.supplierId })
            else await purchaseApi.updateLink(store.storeId, linking.ingredientSupplierId, req)
            await loadDetail(selected.supplierId)
            setLinking(null)
            if (linking === 'new' && linkFor?.id === ingredientId) clearLinkFor()
            setToast(linking === 'new' ? '재료를 연결했어요' : '포장·가격을 수정했어요')
          }}
        />
      )}
      {unlinking && selected && (
        <ConfirmModal
          title={`${unlinking.ingredientName} 연결을 해제할까요?`}
          body={
            unlinking.isDefault
              ? '이 재료의 기본 거래처였어요. 해제하면 기본 거래처가 없는 상태가 돼요. 이미 만든 발주서는 그대로예요.'
              : '이 거래처로 이 재료를 발주할 수 없게 돼요. 이미 만든 발주서는 그대로예요.'
          }
          confirmLabel="해제"
          onClose={() => setUnlinking(null)}
          onConfirm={async () => {
            await purchaseApi.deleteLink(store.storeId, unlinking.ingredientSupplierId)
            await loadDetail(selected.supplierId)
            setUnlinking(null)
            setToast(`${unlinking.ingredientName} 연결을 해제했어요`)
          }}
        />
      )}
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}

const orNull = (v: string) => v.trim() || null

function SupplierModal({
  supplier,
  onClose,
  onSubmit,
}: {
  supplier: Supplier | null
  onClose: () => void
  onSubmit: (req: SupplierRequest) => Promise<void>
}) {
  const [name, setName] = useState(supplier?.name ?? '')
  const [phone, setPhone] = useState(supplier?.phone ?? '')
  const [managerName, setManagerName] = useState(supplier?.managerName ?? '')
  const [memo, setMemo] = useState(supplier?.memo ?? '')
  const { busy, error, run } = useSubmit()
  return (
    <Modal width={440}>
      <h3 className="modal-title">{supplier ? '거래처 수정' : '거래처 등록'}</h3>
      <TextField label="이름" value={name} maxLength={50} placeholder="한우상회" onChange={(e) => setName(e.target.value)} autoFocus />
      <TextField label="전화번호 (선택)" value={phone} maxLength={20} inputMode="tel" placeholder="02-123-4567" onChange={(e) => setPhone(e.target.value.replace(/[^\d-]/g, ''))} />
      <TextField label="담당자 (선택)" value={managerName} maxLength={30} onChange={(e) => setManagerName(e.target.value)} />
      <TextField label="메모 (선택)" value={memo} maxLength={255} placeholder="화·금 오전 배송" onChange={(e) => setMemo(e.target.value)} />
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button
          disabled={name.trim() === '' || busy}
          onClick={() =>
            run(
              () => onSubmit({ name: name.trim(), phone: orNull(phone), managerName: orNull(managerName), memo: orNull(memo) }),
              '저장하지 못했어요. 잠시 후 다시 시도해 주세요',
            )
          }
        >
          {busy ? '저장 중…' : '저장'}
        </Button>
      </div>
    </Modal>
  )
}

// 재료 연결: 이 거래처에서 이 재료를 포장 1개(기준 단위 몇)에 얼마에 산다. 수정은 포장·가격만
function LinkModal({
  link,
  ingredients,
  initialIngredientId,
  onClose,
  onSubmit,
}: {
  link: IngredientSupplier | null
  ingredients: Ingredient[]
  initialIngredientId?: number
  onClose: () => void
  onSubmit: (ingredientId: number, req: { packName: string; packQty: number; packPrice: number }) => Promise<void>
}) {
  const [ingredientId, setIngredientId] = useState<number | ''>(link?.ingredientId ?? (ingredients.some((i) => i.id === initialIngredientId) ? initialIngredientId! : (ingredients[0]?.id ?? '')))
  const [packName, setPackName] = useState(link?.packName ?? '')
  const [packQty, setPackQty] = useState(link ? String(link.packQty) : '')
  const [packPrice, setPackPrice] = useState(link ? String(link.packPrice) : '')
  const { busy, error, run } = useSubmit()
  const unit = link?.unit ?? ingredients.find((i) => i.id === ingredientId)?.unit ?? ''
  const ok = ingredientId !== '' && packName.trim() !== '' && Number(packQty) > 0 && packPrice !== ''
  return (
    <Modal width={440}>
      <h3 className="modal-title">{link ? `${link.ingredientName} 포장·가격 수정` : '재료 연결'}</h3>
      {!link &&
        (ingredients.length === 0 ? (
          <p className="muted">연결할 수 있는 재료가 없어요. 모든 재료가 이미 이 거래처와 연결돼 있어요</p>
        ) : (
          <label className="field">
            <span>재료</span>
            <select className="input" value={ingredientId} onChange={(e) => setIngredientId(Number(e.target.value))}>
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </label>
        ))}
      <TextField label="포장 이름" value={packName} maxLength={10} placeholder="박스" onChange={(e) => setPackName(e.target.value)} />
      <TextField label="포장 1개에 든 양" suffix={unit} inputMode="numeric" value={packQty} onChange={(e) => setPackQty(digits(e.target.value))} />
      <TextField label="포장 1개 가격" suffix="원" inputMode="numeric" value={packPrice} onChange={(e) => setPackPrice(digits(e.target.value))} />
      {!link && <p className="muted">이 재료의 첫 거래처면 자동으로 기본 거래처가 돼요</p>}
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button
          disabled={!ok || busy}
          onClick={() =>
            run(
              () => onSubmit(Number(ingredientId), { packName: packName.trim(), packQty: Number(packQty), packPrice: Number(packPrice) }),
              '저장하지 못했어요. 잠시 후 다시 시도해 주세요',
            )
          }
        >
          {busy ? '저장 중…' : '저장'}
        </Button>
      </div>
    </Modal>
  )
}
