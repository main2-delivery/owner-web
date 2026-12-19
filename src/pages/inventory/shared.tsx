import Button from '../../components/common/Button'
import Modal from '../../components/common/Modal'
import { useSubmit } from './useSubmit'
import type { InventorySource } from '../../hooks/inventory/useInventory'

export function ConfirmModal({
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

// 거래처·발주서·입고는 store-server 에만 있다. 목업·미가입·오류면 이 안내만 보여 준다
export function ServerOnlyNotice({ source, error }: { source: InventorySource; error: string | null }) {
  if (source === 'loading') return <p className="muted">불러오는 중이에요</p>
  return (
    <section className="card">
      <p>
        {source === 'not-subscribed'
          ? '매장 관리에 가입하면 쓸 수 있어요. 재고 현황에서 가입해 주세요.'
          : source === 'mock'
            ? 'store-server 에 연결되면 쓸 수 있어요.'
            : (error ?? '불러오지 못했어요')}
      </p>
    </section>
  )
}
