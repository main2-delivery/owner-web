import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import Button from '../../components/common/Button'
import TextField from '../../components/common/TextField'
import { authApi } from '../../api/auth/authApi'
import { apiErrorMessage } from '../../utils/apiError'

// owner-server OwnerSignupRequest 와 같은 규칙 (서버가 최종 확인한다)
const LOGIN_ID = /^[a-z0-9]{4,20}$/
const PASSWORD = /^(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9\s])\S{8,64}$/
const PHONE = /^01\d{8,9}$/ // 하이픈을 뺀 숫자 기준

type Field = 'name' | 'loginId' | 'password' | 'passwordConfirm' | 'phone'

// 업주 회원가입. POST /api/owner/auth/signup → 성공하면 로그인 화면으로 (아이디를 채워 둔다)
export default function SignupPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState<Record<Field, string>>({ name: '', loginId: '', password: '', passwordConfirm: '', phone: '' })
  const [submitted, setSubmitted] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (key: Field) => (e: { target: { value: string } }) => {
    setForm({ ...form, [key]: e.target.value })
    setServerError(null)
  }

  const errors: Partial<Record<Field, string>> = {}
  if (!form.name.trim()) errors.name = '이름을 입력해 주세요'
  else if (form.name.trim().length > 50) errors.name = '이름은 50자 이하예요'
  if (!LOGIN_ID.test(form.loginId)) errors.loginId = '영문 소문자·숫자 4~20자로 입력해 주세요'
  if (!PASSWORD.test(form.password)) errors.password = '8~64자, 영문 소문자·숫자·특수문자를 하나씩 넣어 주세요 (공백 없이)'
  if (form.passwordConfirm !== form.password) errors.passwordConfirm = '비밀번호가 서로 달라요'
  if (!PHONE.test(form.phone.replace(/-/g, ''))) errors.phone = '01로 시작하는 휴대전화 번호를 입력해 주세요'
  const show = (key: Field) => (submitted ? errors[key] : undefined)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length > 0) return
    setBusy(true)
    try {
      await authApi.signup({ name: form.name.trim(), loginId: form.loginId, password: form.password, phone: form.phone })
      navigate('/login', { replace: true, state: { signedUpId: form.loginId } })
    } catch (err) {
      // 아이디·전화번호 중복은 409 로 사유가 온다
      setServerError(apiErrorMessage(err, '가입하지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <div className="login-band">
        <span>띱 사장님</span>
      </div>
      <form className="login-card" onSubmit={submit} noValidate>
        <h1>사장님 회원가입</h1>
        <p className="muted">가입한 뒤 입점 신청을 하면 주문을 받을 수 있어요</p>

        <TextField label="이름" autoComplete="name" value={form.name} onChange={set('name')} placeholder="김사장" error={show('name')} />
        <TextField label="아이디" autoComplete="username" value={form.loginId} onChange={set('loginId')} placeholder="영문 소문자·숫자 4~20자" error={show('loginId')} />
        <TextField label="비밀번호" type="password" autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="소문자·숫자·특수문자 포함 8자 이상" error={show('password')} />
        <TextField label="비밀번호 확인" type="password" autoComplete="new-password" value={form.passwordConfirm} onChange={set('passwordConfirm')} error={show('passwordConfirm')} />
        <TextField label="휴대전화 번호" type="tel" autoComplete="tel" inputMode="numeric" value={form.phone} onChange={set('phone')} placeholder="010-0000-0000" error={show('phone')} />
        {serverError && <p className="error-text">{serverError}</p>}

        <Button block type="submit" disabled={busy}>
          {busy ? '가입 중…' : '가입하기'}
        </Button>
        <p className="muted center-text">
          이미 계정이 있나요? <Link to="/login">로그인</Link>
        </p>
      </form>
    </div>
  )
}
