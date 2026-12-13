import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import Button from '../../components/common/Button'
import TextField from '../../components/common/TextField'
import { authApi } from '../../api/auth/authApi'
import { login } from '../../hooks/auth/useAuth'
import {
  LOGIN_ID_RULE,
  PASSWORD_RULE,
  PHONE_RULE,
  formatPhone,
  onlyDigits,
  serverFieldErrors,
} from '../../utils/authForm'

type Field = 'loginId' | 'password' | 'passwordConfirm' | 'name' | 'phone'
type Errors = Partial<Record<Field | '_form', string>>

// OWN-01-1: 업주 회원가입 (DUDU-74). 가입 후 바로 로그인하고, 가게가 없으니 입점 신청 화면으로 보낸다
export default function SignupPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ loginId: '', password: '', passwordConfirm: '', name: '', phone: '' })
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)

  const change = (field: Field, value: string) => {
    setForm((prev) => ({ ...prev, [field]: field === 'phone' ? formatPhone(value) : value }))
    setErrors((prev) => ({ ...prev, [field]: undefined, _form: undefined }))
  }

  const validate = (): Errors => {
    const next: Errors = {}
    if (!LOGIN_ID_RULE.test(form.loginId)) next.loginId = '영문 소문자·숫자 4~20자로 입력해 주세요'
    if (!PASSWORD_RULE.test(form.password))
      next.password = '8~64자, 영문 소문자·숫자·특수문자를 각각 하나 이상 넣어 주세요'
    if (form.password !== form.passwordConfirm) next.passwordConfirm = '비밀번호가 서로 달라요'
    if (form.name.trim() === '') next.name = '이름을 입력해 주세요'
    if (!PHONE_RULE.test(onlyDigits(form.phone))) next.phone = '휴대전화 번호를 확인해 주세요 (예: 010-1234-5678)'
    return next
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (submitting) return
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSubmitting(true)
    try {
      await authApi.signup({
        loginId: form.loginId,
        password: form.password,
        name: form.name.trim(),
        phone: onlyDigits(form.phone),
      })
    } catch (err) {
      setErrors(serverFieldErrors(err))
      setSubmitting(false)
      return
    }
    try {
      await login({ loginId: form.loginId, password: form.password })
      navigate('/store/apply', { replace: true })
    } catch {
      // 가입은 됐는데 자동 로그인만 실패한 경우: 로그인 화면에서 직접 로그인
      navigate('/login', { replace: true, state: { signedUp: true } })
    }
  }

  return (
    <div className="login">
      <div className="login-band">
        <span>띱 사장님</span>
      </div>
      <form className="login-card" onSubmit={submit} noValidate>
        <h1>사장님 회원가입</h1>
        <p className="muted">가입 후 바로 입점 신청을 할 수 있어요</p>

        <TextField
          label="아이디"
          placeholder="영문 소문자·숫자 4~20자"
          autoComplete="username"
          value={form.loginId}
          error={errors.loginId}
          onChange={(e) => change('loginId', e.target.value)}
        />
        <TextField
          label="비밀번호"
          type="password"
          placeholder="8자 이상, 소문자·숫자·특수문자 포함"
          autoComplete="new-password"
          value={form.password}
          error={errors.password}
          onChange={(e) => change('password', e.target.value)}
        />
        <TextField
          label="비밀번호 확인"
          type="password"
          placeholder="비밀번호를 한 번 더 입력하세요"
          autoComplete="new-password"
          value={form.passwordConfirm}
          error={errors.passwordConfirm}
          onChange={(e) => change('passwordConfirm', e.target.value)}
        />
        <TextField
          label="이름"
          placeholder="대표자 이름"
          autoComplete="name"
          value={form.name}
          error={errors.name}
          onChange={(e) => change('name', e.target.value)}
        />
        <TextField
          label="휴대전화 번호"
          placeholder="010-1234-5678"
          inputMode="numeric"
          autoComplete="tel"
          value={form.phone}
          error={errors.phone}
          onChange={(e) => change('phone', e.target.value)}
        />
        {errors._form && <p className="error-text">{errors._form}</p>}

        <Button block type="submit" disabled={submitting}>
          {submitting ? '가입 중…' : '가입하기'}
        </Button>
        <p className="login-switch muted">
          이미 계정이 있나요? <Link to="/login">로그인</Link>
        </p>
      </form>
    </div>
  )
}
