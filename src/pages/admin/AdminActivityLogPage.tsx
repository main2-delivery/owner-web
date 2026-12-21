import { useState, type FormEvent } from 'react'
import PageHeader from '../../components/common/PageHeader'
import PeriodPicker, { presetRange } from '../../components/admin/PeriodPicker'
import { useActivityLogs } from '../../hooks/admin/useActivityLogs'
import { ACTIVITY_LABEL, RISK_ACTIVITIES, RISK_ACTIVITY_ORDER } from '../../constants/admin'
import type { DateRange } from '../../types/admin'

const GENERAL_TYPES = Object.keys(ACTIVITY_LABEL).filter((type) => !RISK_ACTIVITIES.has(type))

// "2026-12-21T14:03:22.123" → "12-21 14:03:22"
function formatLogTime(value: string) {
  return value.slice(5, 19).replace('T', ' ')
}

// 행동 로그 텍스트 조회 (DUDU-53). 기간·행동 종류·고객 ID로 좁혀서 최신순, 50건씩 더 보기
// 고객 ID를 누르면 그 고객만 → 한 사람이 어떤 순서로 움직였는지 (이탈 전 패턴 등) 볼 수 있음
export default function AdminActivityLogPage() {
  const [range, setRange] = useState<DateRange>(() => presetRange(1))
  const [type, setType] = useState('')
  const [userIdInput, setUserIdInput] = useState('')
  const [userId, setUserId] = useState('')
  const { logs, hasNext, loading, error, loadMore } = useActivityLogs({ ...range, type, userId })

  const applyUser = (e: FormEvent) => {
    e.preventDefault()
    setUserId(userIdInput.trim())
  }
  const pickUser = (id: number) => {
    setUserId(String(id))
    setUserIdInput(String(id))
  }
  const clearUser = () => {
    setUserId('')
    setUserIdInput('')
  }

  return (
    <div className="page">
      <PageHeader title="행동 로그" description="고객 행동을 최신순으로 보여줘요. 고객 ID를 누르면 그 고객만 볼 수 있어요">
        <PeriodPicker value={range} onChange={(next) => setRange(next)} />
      </PageHeader>

      <div className="admin-filters">
        <select className="input admin-select" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">모든 행동</option>
          <optgroup label="일반">
            {GENERAL_TYPES.map((t) => (
              <option key={t} value={t}>
                {ACTIVITY_LABEL[t]}
              </option>
            ))}
          </optgroup>
          <optgroup label="불만·이탈 신호">
            {RISK_ACTIVITY_ORDER.map((t) => (
              <option key={t} value={t}>
                {ACTIVITY_LABEL[t]}
              </option>
            ))}
          </optgroup>
        </select>
        <form className="admin-filters" onSubmit={applyUser}>
          <input
            className="input admin-user"
            inputMode="numeric"
            placeholder="고객 ID"
            value={userIdInput}
            onChange={(e) => setUserIdInput(e.target.value.replace(/[^0-9]/g, ''))}
          />
          <button type="submit" className="btn btn-secondary btn-md">
            조회
          </button>
          {userId && (
            <button type="button" className="btn btn-secondary btn-md" onClick={() => clearUser()}>
              전체 고객
            </button>
          )}
        </form>
      </div>
      {error && <p className="notice">{error}</p>}

      <section className="card">
        <table className="admin-table admin-log-table">
          <thead>
            <tr>
              <th>시각</th>
              <th>고객</th>
              <th>행동</th>
              <th>대상 ID</th>
              <th>내용</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((log) => (
              <tr key={log.logId}>
                <td>{formatLogTime(log.occurredAt)}</td>
                <td>
                  <button type="button" className="link-btn" onClick={() => pickUser(log.userId)}>
                    {log.userId}
                  </button>
                </td>
                <td>
                  <span className={RISK_ACTIVITIES.has(log.activityType) ? 'log-type risk' : 'log-type'}>
                    {ACTIVITY_LABEL[log.activityType] ?? log.activityType}
                  </span>
                </td>
                <td>{log.targetId ?? '-'}</td>
                <td className="log-detail">{log.detail ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && logs.length === 0 && <p className="muted">이 조건에 맞는 로그가 없어요</p>}
        <div className="between">
          <span className="muted">{logs.length.toLocaleString('ko-KR')}건 표시</span>
          {hasNext && (
            <button type="button" className="btn btn-secondary btn-md" disabled={loading} onClick={() => loadMore()}>
              {loading ? '불러오는 중…' : '50건 더 보기'}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
