import { useState } from 'react'
import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import TextField from '../../components/common/TextField'
import { formatQty, formatWon } from '../../utils/format'
import { useSubmit } from './useSubmit'
import { newRequestId } from '../../utils/requestId'
import { digits } from './inventoryFormat'
import type { InboundCreateRequest, Ingredient, Supplier } from '../../types/inventory'

interface Line {
  key: number
  ingredientId: number | ''
  quantity: string
  amount: string
}

let nextKey = 1
const emptyLine = (ingredientId: number | '' = ''): Line => ({ key: nextKey++, ingredientId, quantity: '', amount: '' })

// 직접 입고 (발주서 없이): 송장 1장 = 거래처(선택) + 품목들. 저장하면 재고가 늘고 원장에 "입고"로 남는다
export default function InboundModal({
  ingredients,
  suppliers,
  initialIngredientId,
  onClose,
  onSubmit,
}: {
  ingredients: Ingredient[]
  suppliers: Supplier[]
  initialIngredientId?: number
  onClose: () => void
  // requestId: 이 모달을 연 동안 같은 번호 (다시 눌러도 서버가 한 번만 입고)
  onSubmit: (req: InboundCreateRequest, requestId: string) => Promise<void>
}) {
  const [requestId] = useState(newRequestId)
  const [supplierId, setSupplierId] = useState<number | ''>('')
  const [memo, setMemo] = useState('')
  const [lines, setLines] = useState<Line[]>(() => [emptyLine(initialIngredientId ?? '')])
  const { busy, error, run } = useSubmit()

  const setLine = (key: number, patch: Partial<Line>) => setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const picked = lines.map((l) => l.ingredientId).filter((id) => id !== '')
  const duplicated = picked.length !== new Set(picked).size
  const filled = lines.every((l) => l.ingredientId !== '' && Number(l.quantity) > 0 && l.amount !== '')
  const total = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)

  return (
    <Modal width={620}>
      <h3 className="modal-title">입고 등록</h3>
      <p className="muted">받은 양은 재료 기준 단위(g·ml·개)로, 금액은 그 품목에 실제로 쓴 돈을 적어 주세요.</p>
      <label className="field">
        <span>거래처</span>
        <select className="input" value={supplierId} onChange={(e) => setSupplierId(e.target.value ? Number(e.target.value) : '')}>
          <option value="">거래처 없음 (시장 등)</option>
          {suppliers.map((s) => (
            <option key={s.supplierId} value={s.supplierId}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div className="line-editor">
        {lines.map((l) => {
          const ing = ingredients.find((i) => i.id === l.ingredientId)
          return (
            <div key={l.key} className="line-row">
              <select
                className="input"
                aria-label="재료"
                value={l.ingredientId}
                onChange={(e) => setLine(l.key, { ingredientId: e.target.value ? Number(e.target.value) : '' })}
              >
                <option value="">재료 선택</option>
                {ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} (현재 {formatQty(i.stock, i.unit)})
                  </option>
                ))}
              </select>
              <TextField
                label="받은 양"
                suffix={ing?.unit ?? ''}
                inputMode="numeric"
                value={l.quantity}
                onChange={(e) => setLine(l.key, { quantity: digits(e.target.value) })}
              />
              <TextField label="금액" suffix="원" inputMode="numeric" value={l.amount} onChange={(e) => setLine(l.key, { amount: digits(e.target.value) })} />
              <button
                type="button"
                className="text-link text-danger"
                aria-label="품목 빼기"
                disabled={lines.length === 1}
                onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
              >
                ×
              </button>
            </div>
          )
        })}
        <button type="button" className="text-link small" onClick={() => setLines((prev) => [...prev, emptyLine()])} disabled={lines.length >= 100}>
          ＋ 품목 추가
        </button>
      </div>
      <TextField label="메모 (선택)" value={memo} maxLength={255} onChange={(e) => setMemo(e.target.value)} />
      {duplicated && <p className="error-text">같은 재료가 두 줄이에요. 한 줄로 합쳐 주세요</p>}
      <div className="soft-row">
        <span className="muted">합계</span>
        <b>{formatWon(total)}</b>
      </div>
      {error && <p className="error-text">{error}</p>}
      <div className="modal-footer">
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          취소
        </Button>
        <Button
          disabled={!filled || duplicated || busy}
          onClick={() =>
            run(
              () =>
                onSubmit({
                  supplierId: supplierId === '' ? null : supplierId,
                  memo: memo.trim() || null,
                  items: lines.map((l) => ({ ingredientId: Number(l.ingredientId), quantity: Number(l.quantity), amount: Number(l.amount) })),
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
