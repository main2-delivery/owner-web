import { useState, type FormEvent } from 'react'
import Button from '../common/Button'
import Pill from '../common/Pill'
import { useStoreClosures } from '../../hooks/store/useStoreInfo'
import { apiErrorMessage } from '../../utils/apiError'
import type { StoreClosure } from '../../types/store'

const DAYS = ['일', '월', '화', '수', '목', '금', '토']
const pad = (n: number) => String(n).padStart(2, '0')

// 2026-12-25T00:00:00 → 12.25(목) 00:00
const formatAt = (iso: string) => {
  const d = new Date(iso)
  return `${d.getMonth() + 1}.${pad(d.getDate())}(${DAYS[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// <input type="datetime-local"> 값(yyyy-MM-ddTHH:mm) ↔ 서버 LocalDateTime(초까지).
// 시작은 지난 시각이어도 된다(지금 바로 휴무). 서버는 끝이 시작·지금보다 뒤인지만 본다
const toServer = (v: string) => `${v}:00`
const localNow = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

// OWN-14 임시 휴무 (DUDU-98). 휴무 중에는 고객 앱에서 주문을 받지 않는다
export default function ClosureCard({ onToast }: { onToast: (message: string) => void }) {
  const { closures, loading, create, end } = useStoreClosures()
  const [form, setForm] = useState({ startAt: '', endAt: '', reason: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // 입력을 바꾸면 이전 오류 문구는 지운다
  const change = (patch: Partial<typeof form>) => {
    setForm({ ...form, ...patch })
    setError(null)
  }
  const filled = form.startAt !== '' && form.endAt !== '' && form.reason.trim() !== ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!filled || busy) return
    setBusy(true)
    setError(null)
    try {
      await create({ startAt: toServer(form.startAt), endAt: toServer(form.endAt), reason: form.reason.trim() })
      setForm({ startAt: '', endAt: '', reason: '' })
      onToast('임시 휴무를 등록했어요')
    } catch (err) {
      setError(apiErrorMessage(err, '휴무를 등록하지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setBusy(false)
    }
  }

  const finish = async (c: StoreClosure) => {
    try {
      await end(c.closureId)
      onToast(c.active ? '휴무를 해제했어요. 지금부터 주문을 받아요' : '휴무 일정을 취소했어요')
    } catch (err) {
      onToast(apiErrorMessage(err, '처리하지 못했어요. 잠시 후 다시 시도해 주세요'))
    }
  }

  return (
    <section className="card grow">
      <h3>임시 휴무</h3>
      {loading ? (
        <p className="muted">휴무 일정을 불러오는 중이에요</p>
      ) : closures.length === 0 ? (
        <p className="muted">잡힌 휴무가 없어요</p>
      ) : (
        closures.map((c) => (
          <div key={c.closureId} className="soft-row">
            <span>
              {c.active && <Pill tone="red">휴무 중</Pill>} {formatAt(c.startAt)} ~ {formatAt(c.endAt)} · {c.reason}
            </span>
            <button type="button" className="text-danger" onClick={() => void finish(c)}>
              {c.active ? '해제' : '취소'}
            </button>
          </div>
        ))
      )}
      <form className="closure-form" onSubmit={submit}>
        <label className="field">
          <span>시작</span>
          <input className="input" type="datetime-local" value={form.startAt} onChange={(e) => change({ startAt: e.target.value })} />
        </label>
        <label className="field">
          <span>끝</span>
          <input className="input" type="datetime-local" min={form.startAt || localNow()} value={form.endAt} onChange={(e) => change({ endAt: e.target.value })} />
        </label>
        <label className="field">
          <span>사유</span>
          <input className="input" maxLength={200} placeholder="개인 사정" value={form.reason} onChange={(e) => change({ reason: e.target.value })} />
        </label>
        <p className="muted">최대 30일까지 잡을 수 있고, 다른 휴무와 겹치면 안 돼요.</p>
        {error && <p className="error-text">{error}</p>}
        <Button type="submit" variant="outline" disabled={!filled || busy}>
          {busy ? '등록 중…' : '＋ 휴무 등록'}
        </Button>
      </form>
    </section>
  )
}
