import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import Button from '../../components/common/Button'
import TextField from '../../components/common/TextField'
import { checkLogin, homePath, login, useAuth } from '../../hooks/auth/useAuth'
import { serverFieldErrors } from '../../utils/authForm'

// 시연용 계정: 시연·둘러보기에서 아이디·비밀번호를 치지 않고 바로 들어간다. 백엔드에 이미 있는 테스트 계정
const DEMO_ACCOUNT = { loginId: 'owner0010', password: 'test1234!' }

// OWN-01: 로그인 (DUDU-74). 성공하면 서버가 HttpOnly 쿠키로 토큰을 내려 주고, 보던 화면(없으면 주문판)으로 간다
export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { status, owner } = useAuth()
  // 로그인 전에 보던 화면. 없으면 계정에 따라 (관리자 /admin, 업주 /orders)
  const from = (location.state as { from?: string; signedUp?: boolean } | null)?.from
  const signedUp = (location.state as { signedUp?: boolean } | null)?.signedUp ?? false

  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // 쿠키가 살아 있으면 바로 주문판으로
  useEffect(() => {
    if (status === 'checking') void checkLogin()
  }, [status])

  const filled = loginId.trim() !== '' && password !== ''

  const doLogin = async (req: { loginId: string; password: string }) => {
    setSubmitting(true)
    setError(null)
    try {
      const me = await login(req)
      navigate(from ?? homePath(me), { replace: true })
    } catch (err) {
      const errors = serverFieldErrors(err)
      // 서버는 아이디·비밀번호 중 무엇이 틀렸는지 알려 주지 않는다 (AUTH_LOGIN_FAILED 하나)
      setError(errors._form ?? '아이디 또는 비밀번호를 확인해 주세요')
    } finally {
      setSubmitting(false)
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!filled || submitting) return
    void doLogin({ loginId: loginId.trim(), password })
  }

  if (status === 'in' && owner) return <Navigate to={from ?? homePath(owner)} replace />

  return (
    <div className="login">
      <div className="login-band">
        <span>띱 사장님</span>
      </div>
      <form className="login-card" onSubmit={submit}>
        <div className="login-logo">띱</div>
        <h1>띱 사장님</h1>
        <p className="muted">주문 접수를 시작하려면 로그인해 주세요</p>

        {signedUp && <p className="notice">가입이 끝났어요. 만든 아이디로 로그인해 주세요</p>}

        <TextField
          label="아이디"
          placeholder="아이디를 입력하세요"
          autoComplete="username"
          value={loginId}
          onChange={(e) => {
            setLoginId(e.target.value)
            setError(null)
          }}
        />
        <TextField
          label="비밀번호"
          type="password"
          placeholder="비밀번호를 입력하세요"
          autoComplete="current-password"
          value={password}
          error={error ?? undefined}
          onChange={(e) => {
            setPassword(e.target.value)
            setError(null)
          }}
        />

        <Button block type="submit" variant={filled ? 'primary' : 'secondary'} disabled={submitting}>
          {submitting ? '로그인 중…' : '로그인'}
        </Button>
        <Button block type="button" variant="outline" disabled={submitting} onClick={() => void doLogin(DEMO_ACCOUNT)}>
          시연용 계정으로 둘러보기
        </Button>
        <p className="login-switch muted">
          아직 계정이 없나요? <Link to="/signup">회원가입</Link>
        </p>
      </form>
    </div>
  )
}
