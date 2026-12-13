import { useState } from 'react'
import Modal from '../common/Modal'
import Button from '../common/Button'
import { REJECT_REASONS } from '../../constants/order'

interface Props {
  onCancel: () => void
  onConfirm: (reason: string) => void
}

export default function RejectReasonModal({ onCancel, onConfirm }: Props) {
  const [reason, setReason] = useState<string | null>(null)

  return (
    <Modal>
      <h3>주문을 거절할까요?</h3>
      <div className="reason-list">
        {REJECT_REASONS.map((r) => (
          <label key={r} className={`reason ${reason === r ? 'checked' : ''}`}>
            <input type="radio" name="reject-reason" checked={reason === r} onChange={() => setReason(r)} />
            {r}
          </label>
        ))}
      </div>
      <p className="muted">거절하면 고객에게 결제 취소 안내가 가요</p>
      <div className="modal-footer">
        <Button variant="secondary" onClick={onCancel}>
          취소
        </Button>
        <Button variant="danger" disabled={!reason} onClick={() => reason && onConfirm(reason)}>
          거절하기
        </Button>
      </div>
    </Modal>
  )
}
