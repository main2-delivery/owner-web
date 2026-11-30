import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import Button from '../../components/common/Button'
import { useAuth } from '../../hooks/auth/useAuth'
import { apiErrorMessage } from '../../utils/apiError'

interface LocationState {
  from?: string // 로그인 전에 열려던 주소 (RequireAuth)
  signedUpId?: string // 방금 가입한 아이디 (SignupPage)
}

// OWN-01: 로그인. POST /api/owner/auth/login → 토큰은 HttpOnly 쿠키로 받는다
export default function LoginPage() {
  const navigate = useNavigate()
  const state = (useLocation().state ?? {}) as LocationState
  const { status, login } = useAuth()
  const [loginId, setLoginId] = useState(state.signedUpId ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (status === 'in') return <Navigate to={state.from ?? '/orders'} replace />

  const filled = loginId.trim() !== '' && password !== ''

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!filled) return setError('아이디와 비밀번호를 입력해 주세요')
    setBusy(true)
    try {
      await login({ loginId: loginId.trim(), password })
      navigate(state.from ?? '/orders', { replace: true })
    } catch (err) {
      setError(apiErrorMessage(err, '로그인하지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <div className="login-band">
        <span>띱 사장님</span>
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="login-logo">띱</div>
        <h1>띱 사장님</h1>
        <p className="muted">
          {state.signedUpId ? '가입했어요. 로그인해 주세요' : '주문 접수를 시작하려면 로그인해 주세요'}
        </p>

        <label className="field">
          <span>아이디</span>
          <input
            className="input"
            autoComplete="username"
            placeholder="영문 소문자·숫자"
            value={loginId}
            onChange={(e) => {
              setLoginId(e.target.value)
              setError(null)
            }}
          />
        </label>
        <label className="field">
          <span>비밀번호</span>
          <input
            className={`input ${error ? 'input-error' : ''}`}
            type="password"
            autoComplete="current-password"
            placeholder="비밀번호를 입력하세요"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value)
              setError(null)
            }}
          />
        </label>
        {error && <p className="error-text">{error}</p>}

        <Button block type="submit" variant={filled ? 'primary' : 'secondary'} disabled={busy || status === 'checking'}>
          {busy ? '로그인 중…' : '로그인'}
        </Button>
        <p className="muted center-text">
          아직 계정이 없나요? <Link to="/signup">회원가입</Link>
        </p>
      </form>
    </div>
  )
}
