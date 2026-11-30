import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import TextField from '../../components/common/TextField'
import Button from '../../components/common/Button'
import { useStoreApplication } from '../../hooks/store/useStoreInfo'
import { apiErrorMessage } from '../../utils/apiError'
import { STORE_CATEGORIES } from '../../mocks/store'
import type { StoreCreateRequest } from '../../types/store'

// owner-server StoreService 와 같은 형식
const BUSINESS_NO = /^\d{3}-\d{2}-\d{5}$/
const STORE_PHONE = /^\d{2,4}-\d{3,4}-\d{4}$/

// OWN-12: 입점 신청 (POST /api/owner/stores). 만들어진 가게는 준비중(PREPARING)으로 시작한다.
// 심사 단계는 백엔드에 아직 없어서, 신청하면 바로 가게 정보 화면으로 간다
export default function StoreApplyPage() {
  const navigate = useNavigate()
  const { apply } = useStoreApplication()
  return (
    <ApplyForm
      onSubmit={async (req) => {
        await apply(req)
        navigate('/store', { replace: true })
      }}
    />
  )
}

function ApplyForm({ onSubmit }: { onSubmit: (req: StoreCreateRequest) => Promise<void> }) {
  const [form, setForm] = useState({ name: '', categoryId: '', phone: '', ownerName: '', businessNumber: '', minOrderAmount: '', address: '' })
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  const errors: Partial<Record<keyof typeof form, string>> = {}
  if (!form.name.trim()) errors.name = '가게 이름을 입력해 주세요'
  if (!STORE_PHONE.test(form.phone.trim())) errors.phone = '031-123-4567 형식으로 입력해 주세요'
  if (!form.address.trim()) errors.address = '주소를 입력해 주세요'
  if (!BUSINESS_NO.test(form.businessNumber)) errors.businessNumber = '000-00-00000 형식으로 입력해 주세요'
  const show = (key: keyof typeof form) => (submitted ? errors[key] : undefined)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length > 0) return
    setBusy(true)
    setServerError(null)
    try {
      await onSubmit({
        name: form.name.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        categoryId: form.categoryId ? Number(form.categoryId) : null,
        businessNumber: form.businessNumber,
      })
    } catch (err) {
      setServerError(apiErrorMessage(err, '입점 신청을 하지 못했어요. 잠시 후 다시 시도해 주세요'))
      setBusy(false)
    }
  }

  return (
    <form className="page" onSubmit={submit}>
      <PageHeader title="입점 신청" description="가게 정보를 입력하면 영업일 기준 1~2일 안에 심사 결과를 알려드려요" />
      <div className="row grow-y">
        <section className="card grow">
          <ol className="steps">
            <li className="active">
              <b>1</b>기본 정보
            </li>
            <li>
              <b>2</b>사업자 확인
            </li>
            <li>
              <b>3</b>심사
            </li>
          </ol>
          <div className="form-grid cols-3">
            <TextField label="가게 이름" value={form.name} onChange={set('name')} placeholder="한끼분식" error={show('name')} />
            <label className="field">
              <span>업종 카테고리</span>
              <select className="input" value={form.categoryId} onChange={set('categoryId')}>
                <option value="">선택해 주세요</option>
                {STORE_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <TextField label="가게 전화번호" value={form.phone} onChange={set('phone')} placeholder="031-000-0000" error={show('phone')} />
            <TextField label="대표자명" value={form.ownerName} onChange={set('ownerName')} placeholder="김사장" />
            <TextField label="사업자등록번호" value={form.businessNumber} onChange={set('businessNumber')} placeholder="000-00-00000" error={show('businessNumber')} />
            <TextField label="최소 주문 금액" value={form.minOrderAmount} onChange={set('minOrderAmount')} inputMode="numeric" placeholder="12000" suffix="원" />
          </div>
          <div className="address-row">
            <TextField className="grow" label="가게 주소" value={form.address} onChange={set('address')} placeholder="도로명 주소" error={show('address')} />
            <Button type="button" variant="outline" disabled title="주소 검색 API 연동 예정">
              주소 검색
            </Button>
          </div>
          <p className="muted">대표 이미지는 신청한 뒤 가게 정보 화면에서 올릴 수 있어요.</p>
        </section>
        <aside className="col w-340">
          <section className="card card-notice">
            <h3>심사 안내</h3>
            <ul className="bullets">
              <li>사업자등록번호는 국세청 조회로 확인해요</li>
              <li>심사 중에도 메뉴는 미리 등록할 수 있어요</li>
              <li>승인되면 바로 영업을 시작할 수 있어요</li>
            </ul>
          </section>
          <div className="grow" />
          {serverError && <p className="error-text">{serverError}</p>}
          <Button type="submit" className="btn-lg" disabled={busy}>
            {busy ? '신청 중…' : '입점 신청하기'}
          </Button>
        </aside>
      </div>
    </form>
  )
}
