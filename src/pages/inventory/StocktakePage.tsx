import { useCallback, useRef, useState } from 'react'
import { newRequestId } from '../../utils/requestId'
import { Link } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import Toast from '../../components/common/Toast'
import { useInventory } from '../../hooks/inventory/useInventory'
import { useCorrections } from '../../hooks/inventory/useCorrections'
import { formatQty } from '../../utils/format'
import { apiErrorMessage } from '../../utils/apiError'
import type { CorrectionSuggestion, Ingredient } from '../../types/inventory'

// 4주 평균 로스율 (서버 계산값, 목업)
const AVG_LOSS_RATE = 0.06
const LOSS_TARGET_ID = 1 // 떡볶이 떡

const signed = (delta: number, unit: string) => (delta === 0 ? `±0${unit}` : `${delta > 0 ? '+' : '−'}${formatQty(Math.abs(delta), unit)}`)

// OWN-22: 실사 보정. 세어 본 수량을 저장하면 재고 원장에 조정 기록이 남는다 (DUDU-36, 65).
// 서버 연동: 조정(실제 수량 + 사유, 차이는 서버 계산) · 원장 이력 · 레시피 보정 제안(실사 저장 뒤 서버가 계산, 잠시 뒤 나타남)
export default function StocktakePage() {
  const inv = useInventory()
  const { source, ingredients, recipe, byId, adjustReasons } = inv
  const isApi = source === 'api'
  const [counted, setCounted] = useState<Record<number, string>>({})
  const [reasons, setReasons] = useState<Record<number, string>>({})
  const [failed, setFailed] = useState<Record<number, string>>({})
  const requestIds = useRef<Record<number, string>>({}) // 재료별 조정 요청 번호 (멱등 키)
  const [saving, setSaving] = useState(false)
  const [suggestionDone, setSuggestionDone] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  const corrections = useCorrections(isApi)

  const filled = ingredients.filter((i) => (counted[i.id] ?? '') !== '')
  // 서버 모드는 채운 줄마다 사유가 있어야 저장할 수 있다
  const noReason = isApi ? filled.filter((i) => !reasons[i.id]).length : 0
  const missingReason = noReason > 0

  const save = async () => {
    if (!isApi) {
      inv.applyStocktake(Object.fromEntries(filled.map((i) => [i.id, Number(counted[i.id])])))
      setCounted({})
      setToast(`${filled.length}개 재료를 보정했어요`)
      return
    }
    setSaving(true)
    setFailed({})
    // 재료마다 한 건씩 (서버가 재료 행을 잠그고 차이를 계산한다). 실패한 줄만 입력을 남긴다
    const errors: Record<number, string> = {}
    let changed = 0
    let same = 0
    for (const i of filled) {
      try {
        // 재료마다 요청 번호: 실패해서 다시 저장해도 같은 번호 → 첫 요청이 사실 저장됐으면 서버가 그 결과를 돌려줌 (원장 한 번만)
        const requestId = (requestIds.current[i.id] ??= newRequestId())
        const r = await inv.adjust(i.id, Number(counted[i.id]), reasons[i.id], requestId)
        delete requestIds.current[i.id]
        if (r.delta === 0) same++
        else changed++
      } catch (e) {
        errors[i.id] = apiErrorMessage(e, '저장하지 못했어요')
      }
    }
    const done = (id: number) => errors[id] == null
    setCounted((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !done(Number(id)))))
    setReasons((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => !done(Number(id)))))
    setFailed(errors)
    setSaving(false)
    void inv.afterStockChange()
    corrections.refreshSoon() // 실사 보정 제안은 서버가 따로 계산 → 잠시 뒤 다시 불러옴
    const failCount = Object.keys(errors).length
    const parts = [changed && `${changed}개 보정`, same && `${same}개 차이 없음 기록`, failCount && `${failCount}개 실패`].filter(Boolean)
    setToast(parts.join(' · ') || '저장할 게 없어요')
  }

  const header = <PageHeader title="실사 보정" description="세어 본 재료만 수량을 적으면 돼요. 장부와의 차이를 원장에 기록해요" />

  if (source === 'loading')
    return (
      <div className="page">
        {header}
        <p className="muted">재고를 불러오는 중이에요</p>
      </div>
    )
  if (source === 'not-subscribed' || source === 'error')
    return (
      <div className="page">
        {header}
        <section className="card">
          <p>{source === 'error' ? inv.error : '매장 관리에 가입하면 실사 보정을 쓸 수 있어요.'}</p>
          <Link to="/inventory" className="text-link">
            재고 현황으로
          </Link>
        </section>
      </div>
    )

  const target = byId(LOSS_TARGET_ID)
  const recipeItem = recipe.items.find((it) => it.ingredientId === LOSS_TARGET_ID)

  return (
    <div className="page">
      {header}
      {source === 'mock' && <p className="muted">store-server 에 연결하지 못해 목업 재고를 보여 주고 있어요</p>}
      <div className="row grow-y">
        <section className="card grow table-card" style={{ overflowX: 'auto' }}>
          {ingredients.length === 0 ? (
            <div className="empty">
              <strong>아직 등록한 재료가 없어요</strong>
              <p className="muted">재고 현황에서 재료를 먼저 등록해 주세요</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>재료</th>
                  <th>장부 재고</th>
                  <th>실사 수량</th>
                  <th>차이</th>
                  <th>로스율</th>
                  {isApi && <th>사유</th>}
                </tr>
              </thead>
              <tbody>
                {ingredients.map((i) => (
                  <StocktakeRow
                    key={i.id}
                    ingredient={i}
                    isApi={isApi}
                    raw={counted[i.id] ?? ''}
                    reason={reasons[i.id] ?? ''}
                    reasons={adjustReasons}
                    error={failed[i.id]}
                    onCount={(v) => {
                      delete requestIds.current[i.id] // 센 값을 바꾸면 새 요청
                      setCounted({ ...counted, [i.id]: v })
                    }}
                    onReason={(v) => setReasons({ ...reasons, [i.id]: v })}
                  />
                ))}
              </tbody>
            </table>
          )}
          {ingredients.length > 0 && (
            <div
              className="soft-row"
              style={{
                position: 'sticky',
                bottom: 0,
                margin: '8px 0 12px',
                boxShadow: '0 -6px 12px rgba(255,255,255,0.9)',
              }}
            >
              <div>
                <b>
                  센 재료 {filled.length} / {ingredients.length}
                </b>
                <p className="muted">
                  {filled.length === 0
                    ? '안 센 재료는 비워 두면 그대로예요'
                    : missingReason
                      ? `사유를 안 고른 재료가 ${noReason}개 있어요`
                      : '저장하면 차이만큼 재고가 맞춰져요'}
                </p>
              </div>
              <Button disabled={filled.length === 0 || missingReason || saving} onClick={() => void save()}>
                {saving ? '저장 중…' : filled.length ? `${filled.length}개 보정 저장` : '보정 저장'}
              </Button>
            </div>
          )}
        </section>
        <aside className="col w-380">
          {isApi &&
            corrections.items.map((c) => (
              <CorrectionCard
                key={c.suggestionId}
                c={c}
                busy={corrections.busyId === c.suggestionId}
                onRespond={async (action) => {
                  const err = await corrections.respond(c.suggestionId, action)
                  setToast(err ?? (action === 'apply' ? `${c.menuName ?? '메뉴'} 레시피에 반영했어요` : '이번 제안은 넘겼어요'))
                }}
              />
            ))}
          {isApi && corrections.error && <p className="error-text">{corrections.error}</p>}
          {!isApi && target && recipeItem && !suggestionDone && (
            <section className="card card-orange">
              <Pill tone="solid">보정 제안</Pill>
              <h3>
                {target.name} 로스율이 4주 평균 {AVG_LOSS_RATE * 100}%예요
              </h3>
              <p>
                레시피 1인분 {recipeItem.amount}
                {recipeItem.unit} → {Math.round(recipeItem.amount * (1 + AVG_LOSS_RATE))}
                {recipeItem.unit}으로 바꾸면 장부와 실제 재고가 맞아요
              </p>
              <div className="button-row">
                <Button variant="secondary" className="btn-md grow" onClick={() => setSuggestionDone(true)}>
                  나중에
                </Button>
                <Button
                  className="btn-md grow"
                  onClick={() => {
                    inv.adjustRecipe(LOSS_TARGET_ID, AVG_LOSS_RATE)
                    setSuggestionDone(true)
                    setToast('레시피에 반영했어요')
                  }}
                >
                  레시피에 반영
                </Button>
              </div>
            </section>
          )}
          {isApi ? (
            <section className="card">
              <h3>지난 실사 기록</h3>
              <p className="muted">저장한 실사는 재고 원장에 "조정"으로 남아요. 언제 얼마나 맞췄는지 거기서 볼 수 있어요.</p>
              <Link className="text-link small" to="/inventory/ledger">
                재고 원장 보기 →
              </Link>
            </section>
          ) : (
            <section className="card grow">
              <h3>재고 원장 · {target?.name}</h3>
              <ul className="ledger">
                {inv.ledger.map((e) => (
                  <li key={e.time + e.label}>
                    <span className="muted">{e.time}</span>
                    <span className="grow">{e.label}</span>
                    <b className={e.delta > 0 ? 'text-good' : e.kind === 'STOCKTAKE' ? 'text-danger' : 'muted'}>
                      {e.delta > 0 ? '+' : '−'}
                      {Math.abs(e.delta).toFixed(2)}kg
                    </b>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>
      </div>
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}

function StocktakeRow({
  ingredient: i,
  isApi,
  raw,
  reason,
  reasons,
  error,
  onCount,
  onReason,
}: {
  ingredient: Ingredient
  isApi: boolean
  raw: string
  reason: string
  reasons: { code: string; label: string }[]
  error?: string
  onCount: (v: string) => void
  onReason: (v: string) => void
}) {
  const value = raw === '' ? null : Number(raw)
  const diff = value == null ? null : +(value - i.stock).toFixed(2)
  const loss = diff != null && i.stock > 0 ? Math.max(0, -diff / i.stock) : null
  return (
    <tr>
      <td>
        <b>{i.name}</b>
        {error && <div className="error-text">{error}</div>}
      </td>
      <td className="muted">{formatQty(i.stock, i.unit)}</td>
      <td>
        <span className="input-wrap qty-input">
          <input
            className="input"
            // 서버 수량은 기준 단위(g·ml·개) 정수
            inputMode={isApi ? 'numeric' : 'decimal'}
            placeholder="—"
            value={raw}
            onChange={(e) => onCount(e.target.value.replace(isApi ? /[^\d]/g : /[^\d.]/g, ''))}
            aria-label={`${i.name} 실사 수량`}
          />
          <span className="input-suffix">{i.unit}</span>
        </span>
      </td>
      <td className={diff ? 'text-danger strong' : 'muted'}>{diff == null ? '—' : diff === 0 ? '차이 없음' : signed(diff, i.unit)}</td>
      <td className={loss != null && loss >= 0.04 ? 'text-danger strong' : 'muted'}>{loss == null ? '—' : `${(loss * 100).toFixed(1)}%`}</td>
      {isApi && (
        <td>
          <select className="input" aria-label={`${i.name} 조정 사유`} value={reason} disabled={raw === ''} onChange={(e) => onReason(e.target.value)}>
            <option value="">사유 선택</option>
            {reasons.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label}
              </option>
            ))}
          </select>
        </td>
      )}
    </tr>
  )
}

// 실사 보정 제안 카드 (DUDU-65): "카페 라떼 · 우유 220ml → 237ml"
//  근거: 최근 실사들로 보면 레시피보다 약 (k−1)% 더(덜) 쓰이고 있음, 흔들림 ±sd
function CorrectionCard({ c, busy, onRespond }: { c: CorrectionSuggestion; busy: boolean; onRespond: (action: 'apply' | 'dismiss') => void }) {
  const pct = (x: number) => `${Math.abs(x * 100).toFixed(1)}%`
  const more = c.k >= 1
  return (
    <section className="card card-orange">
      <Pill tone="solid">보정 제안</Pill>
      <h3>
        {c.menuName ?? '메뉴'} · {c.ingredientName} {formatQty(c.recipeQty, c.unit)} → {formatQty(c.newQty, c.unit)}
      </h3>
      <p>
        실사 {c.intervalCount}번을 보면 레시피보다 약 {pct(c.k - 1)} {more ? '더' : '덜'} 쓰이고 있어요 (흔들림 ±{pct(c.sd)}). 바꾸면 장부와 실제 재고가 더 잘
        맞아요.
      </p>
      <div className="button-row">
        <Button variant="secondary" className="btn-md grow" disabled={busy} onClick={() => onRespond('dismiss')}>
          나중에
        </Button>
        <Button className="btn-md grow" disabled={busy} onClick={() => onRespond('apply')}>
          {busy ? '처리 중…' : '레시피에 반영'}
        </Button>
      </div>
    </section>
  )
}
