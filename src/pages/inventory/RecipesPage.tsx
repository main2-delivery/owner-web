import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import TextField from '../../components/common/TextField'
import Toast from '../../components/common/Toast'
import FilterChips from '../../components/common/FilterChips'
import { useInventory } from '../../hooks/inventory/useInventory'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import { recipeApi } from '../../api/inventory/recipeApi'
import { apiErrorMessage } from '../../utils/apiError'
import { formatQty, formatWon } from '../../utils/format'
import { ConfirmModal, ServerOnlyNotice } from './shared'
import { digits } from './inventoryFormat'
import type { MenuRecipe, StoreMenu } from '../../types/inventory'

interface Line {
  key: number
  ingredientId: number | ''
  quantity: string
}

const MAX_LINES = 50
let nextKey = 1
const toLines = (recipe: MenuRecipe): Line[] =>
  recipe.items.map((it) => ({
    key: nextKey++,
    ingredientId: it.ingredientId,
    quantity: String(it.quantity),
  }))
// 저장된 레시피와 같은지 비교하는 모양 (줄 순서는 무시)
const signature = (lines: { ingredientId: number | ''; quantity: string | number }[]) =>
  lines
    .map((l) => `${l.ingredientId}:${l.quantity}`)
    .sort()
    .join(',')

// 레시피 (store-server, DUDU-36): 메뉴 1개에 재료를 얼마나 쓰는지. 주문이 접수되면 서버가 이대로 재고를 뺀다
// 메뉴는 메뉴 관리(owner-server) 메뉴의 복사본이라 여기서는 고르기만 한다
export default function RecipesPage() {
  const inv = useInventory()
  const isApi = inv.source === 'api'
  const { store } = useCurrentStore()
  const [menus, setMenus] = useState<StoreMenu[]>([])
  const [menusLoading, setMenusLoading] = useState(true)
  const [menusError, setMenusError] = useState<string | null>(null)
  const [syncing, setSyncing] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [pendingId, setPendingId] = useState<number | null>(null) // 저장 안 한 채 다른 메뉴를 고름
  const [recipe, setRecipe] = useState<MenuRecipe | null>(null)
  const [recipeError, setRecipeError] = useState<string | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  const requested = useRef<number | null>(null)
  const [onlyMissing, setOnlyMissing] = useState<'ALL' | 'MISSING'>('ALL')

  useEffect(() => {
    if (!isApi) return
    let alive = true
    recipeApi
      .getMenus(store.storeId)
      .then((list) => alive && setMenus(list))
      .catch((e) => alive && setMenusError(apiErrorMessage(e, '메뉴를 불러오지 못했어요')))
      .finally(() => alive && setMenusLoading(false))
    return () => {
      alive = false
    }
  }, [isApi, store.storeId])

  const selected = menus.find((m) => m.menuId === selectedId) ?? menus[0]
  const selectedMenuId = selected?.menuId ?? null

  useEffect(() => {
    if (selectedMenuId == null) return
    requested.current = selectedMenuId
    setRecipe(null)
    setRecipeError(null)
    setSaveError(null)
    recipeApi
      .getRecipe(store.storeId, selectedMenuId)
      .then((r) => {
        if (requested.current !== selectedMenuId) return
        setRecipe(r)
        setLines(toLines(r))
      })
      .catch((e) => {
        if (requested.current === selectedMenuId) setRecipeError(apiErrorMessage(e, '레시피를 불러오지 못했어요'))
      })
  }, [store.storeId, selectedMenuId])

  const sync = async () => {
    setSyncing(true)
    try {
      const list = await recipeApi.syncMenus(store.storeId)
      setMenus(list)
      setMenusError(null)
      setToast(`메뉴 ${list.length}개를 다시 불러왔어요`)
    } catch (e) {
      setToast(apiErrorMessage(e, '메뉴를 불러오지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setSyncing(false)
    }
  }

  const header = (
    <PageHeader title="레시피" description="메뉴 1개에 재료를 얼마나 쓰는지 적어 두면, 주문이 접수될 때 재고가 자동으로 빠져요">
      {isApi && (
        <Button variant="secondary" onClick={sync} disabled={syncing}>
          {syncing ? '불러오는 중…' : '메뉴 다시 불러오기'}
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

  const missingCount = menus.filter((m) => m.recipeCount === 0).length
  const shownMenus = onlyMissing === 'MISSING' ? menus.filter((m) => m.recipeCount === 0 || m.menuId === selectedMenuId) : menus

  const setLine = (key: number, patch: Partial<Line>) => setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const picked = lines.map((l) => l.ingredientId).filter((id) => id !== '')
  const duplicated = picked.length !== new Set(picked).size
  const filled = lines.every((l) => l.ingredientId !== '' && Number(l.quantity) > 0 && Number(l.quantity) <= 1_000_000)
  const dirty = recipe != null && signature(lines) !== signature(recipe.items)
  // 지금 재고로 몇 개 만들 수 있는지: 재료마다 재고 ÷ 사용량 중 가장 작은 값
  const makeable =
    recipe && recipe.items.length > 0 && !dirty
      ? Math.min(...recipe.items.map((it) => Math.floor(Math.max(0, inv.byId(it.ingredientId)?.stock ?? 0) / it.quantity)))
      : null

  const choose = (menuId: number) => {
    if (menuId === selectedMenuId) return
    if (dirty) setPendingId(menuId)
    else setSelectedId(menuId)
  }

  const save = async () => {
    if (!selected) return
    setSaving(true)
    setSaveError(null)
    try {
      const saved = await recipeApi.saveRecipe(store.storeId, selected.menuId, {
        items: lines.map((l) => ({
          ingredientId: Number(l.ingredientId),
          quantity: Number(l.quantity),
        })),
      })
      setRecipe(saved)
      setLines(toLines(saved))
      setMenus((prev) => prev.map((m) => (m.menuId === saved.menuId ? { ...m, recipeCount: saved.items.length } : m)))
      setToast(saved.items.length ? `'${saved.menuName}' 레시피를 저장했어요` : `'${saved.menuName}' 레시피를 비웠어요`)
    } catch (e) {
      setSaveError(apiErrorMessage(e, '저장하지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page">
      {header}
      <div className="row grow-y">
        <section className="card grow table-card">
          {menusError && <p className="error-text">{menusError}</p>}
          {!menusLoading && menus.length === 0 ? (
            <div className="empty">
              <strong>불러온 메뉴가 없어요</strong>
              <p className="muted">
                메뉴 관리에 메뉴를 등록했다면 <b>메뉴 다시 불러오기</b>를 눌러 주세요
              </p>
              <Link className="text-link" to="/menus">
                메뉴 관리로 가기
              </Link>
            </div>
          ) : (
            <>
              <div className="inline" style={{ padding: '10px 0 4px' }}>
                <span className="grow muted">
                  {missingCount > 0 ? (
                    <span className="text-danger">레시피가 없는 메뉴 {missingCount}개 · 팔아도 재고가 안 빠져요</span>
                  ) : (
                    menus.length > 0 && '모든 메뉴에 레시피가 있어요'
                  )}
                </span>
                <FilterChips
                  options={[
                    { value: 'ALL', label: `전체 ${menus.length}` },
                    { value: 'MISSING', label: `레시피 없음 ${missingCount}` },
                  ]}
                  value={onlyMissing}
                  onChange={setOnlyMissing}
                />
              </div>
              <table className="table">
                <thead>
                  <tr>
                    <th>메뉴</th>
                    <th>레시피</th>
                    <th>가격</th>
                  </tr>
                </thead>
                <tbody>
                  {menusLoading && (
                    <tr>
                      <td colSpan={3} className="muted">
                        메뉴를 불러오는 중이에요
                      </td>
                    </tr>
                  )}
                  {shownMenus.map((m) => (
                    <tr key={m.menuId} className={`clickable${m.menuId === selectedMenuId ? ' is-selected' : ''}`} onClick={() => choose(m.menuId)}>
                      <td>
                        <b>{m.name}</b>
                      </td>
                      <td>{m.recipeCount > 0 ? <span className="muted">재료 {m.recipeCount}개</span> : <Pill tone="red">레시피 없음</Pill>}</td>
                      <td className="price">{m.price != null ? formatWon(m.price) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
        </section>
        {selected && (
          <aside className="col w-380">
            <section className="card">
              <div className="inline">
                <h3 className="grow">{selected.name}</h3>
                {recipe && (recipe.items.length ? <Pill tone="green">재료 {recipe.items.length}개</Pill> : <Pill tone="gray">레시피 없음</Pill>)}
              </div>
              <p className="muted">메뉴 1개를 만들 때 쓰는 양을 기준 단위(g·ml·개)로 적어 주세요.</p>
              {recipeError && <p className="error-text">{recipeError}</p>}
              {!recipe && !recipeError && <p className="muted">레시피를 불러오는 중이에요</p>}
              {recipe && (
                <>
                  <div className="line-editor">
                    {lines.length === 0 && <p className="muted">아직 재료가 없어요. 레시피가 없으면 주문이 들어와도 재고를 빼지 않아요.</p>}
                    {lines.map((l) => {
                      const ing = inv.byId(Number(l.ingredientId))
                      return (
                        <div key={l.key} className="line-row recipe">
                          <select
                            className="input"
                            aria-label="재료"
                            value={l.ingredientId}
                            onChange={(e) =>
                              setLine(l.key, {
                                ingredientId: e.target.value ? Number(e.target.value) : '',
                              })
                            }
                          >
                            <option value="">재료 선택</option>
                            {inv.ingredients.map((i) => (
                              <option key={i.id} value={i.id}>
                                {i.name}
                              </option>
                            ))}
                          </select>
                          <TextField
                            label="사용량"
                            suffix={ing?.unit ?? ''}
                            inputMode="numeric"
                            value={l.quantity}
                            onChange={(e) =>
                              setLine(l.key, {
                                quantity: digits(e.target.value),
                              })
                            }
                          />
                          <button
                            type="button"
                            className="text-link text-danger"
                            aria-label="재료 빼기"
                            onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
                          >
                            ×
                          </button>
                        </div>
                      )
                    })}
                    <button
                      type="button"
                      className="text-link small"
                      onClick={() => setLines((prev) => [...prev, { key: nextKey++, ingredientId: '', quantity: '' }])}
                      disabled={lines.length >= MAX_LINES || inv.ingredients.length === 0}
                    >
                      ＋ 재료 추가
                    </button>
                    {inv.ingredients.length === 0 && (
                      <p className="muted">
                        먼저{' '}
                        <Link className="text-link" to="/inventory">
                          재고 현황
                        </Link>
                        에서 재료를 등록해 주세요
                      </p>
                    )}
                  </div>
                  {duplicated && <p className="error-text">같은 재료가 두 줄이에요. 한 줄로 합쳐 주세요</p>}
                  {makeable != null && (
                    <div className="soft-row">
                      <span className="muted">지금 재고로</span>
                      <b>약 {makeable.toLocaleString()}개 만들 수 있어요</b>
                    </div>
                  )}
                  {saveError && <p className="error-text">{saveError}</p>}
                  <div className="inline">
                    <span className="grow" />
                    <Button variant="secondary" disabled={!dirty || saving} onClick={() => setLines(toLines(recipe))}>
                      되돌리기
                    </Button>
                    <Button disabled={!dirty || !filled || duplicated || saving} onClick={save}>
                      {saving ? '저장 중…' : '저장'}
                    </Button>
                  </div>
                </>
              )}
            </section>
            {recipe && recipe.items.length > 0 && (
              <section className="card">
                <h3>주문 1건에 빠지는 양</h3>
                {recipe.items.map((it) => {
                  const stock = inv.byId(it.ingredientId)?.stock
                  return (
                    <div key={it.ingredientId} className="soft-row">
                      <span>{it.ingredientName}</span>
                      <span>
                        <b>{formatQty(it.quantity, it.unit)}</b>
                        {stock != null && <span className="muted"> · 재고 {formatQty(stock, it.unit)}</span>}
                      </span>
                    </div>
                  )
                })}
                <p className="muted">
                  재고가 모자라도 주문은 받아요. 이때 재고가 마이너스로 보이니{' '}
                  <Link className="text-link" to="/inventory/stocktake">
                    실사 보정
                  </Link>
                  으로 맞춰 주세요.
                </p>
              </section>
            )}
          </aside>
        )}
      </div>
      {pendingId != null && (
        <ConfirmModal
          title="저장하지 않은 변경이 있어요"
          body="다른 메뉴로 넘어가면 지금 고친 레시피는 사라져요."
          confirmLabel="버리고 넘어가기"
          onClose={() => setPendingId(null)}
          onConfirm={async () => {
            setSelectedId(pendingId)
            setPendingId(null)
          }}
        />
      )}
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}
