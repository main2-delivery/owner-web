import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import TextField from '../../components/common/TextField'
import Button from '../../components/common/Button'
import Pill from '../../components/common/Pill'
import ImagePicker from '../../components/common/ImagePicker'
import AddressSearchModal from '../../components/common/AddressSearchModal'
import { joinAddress } from '../../utils/address'
import { useStoreApplication } from '../../hooks/store/useStoreInfo'
import { useStoreCategories } from '../../hooks/store/useStoreCategories'
import { useAuth } from '../../hooks/auth/useAuth'
import { apiErrorMessage } from '../../utils/apiError'
import type { StoreCreateRequest } from '../../types/store'

const BUSINESS_NO = /^\d{3}-\d{2}-\d{5}$/

const AMOUNT = /^\d+$/

type ApplyExtra = { logoUrl: string | null }

// OWN-12: 입점 신청 → 입점 완료(지금은 자동 승인). storeApi.apply (POST /api/owner/stores, DUDU-17)
export default function StoreApplyPage() {
  const { application, apply } = useStoreApplication()
  if (application) return <ApplicationPending appliedAt={application.appliedAt} name={application.name} />
  return <ApplyForm onSubmit={apply} />
}

function ApplyForm({ onSubmit }: { onSubmit: (req: StoreCreateRequest, extra: ApplyExtra) => Promise<void> }) {
  const [form, setForm] = useState({ name: '', categoryId: '', phone: '', businessNumber: '', minOrderAmount: '', deliveryFee: '', address: '', addressDetail: '' })
  const [image, setImage] = useState<string | null>(null)
  const [searchingAddress, setSearchingAddress] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  // 가게 카테고리는 서버 목록에서 필수로 고른다 (고객 앱 홈 카테고리·가게 목록 거르기와 같은 값)
  const { categories, loading: categoriesLoading } = useStoreCategories()
  const noCategories = !categoriesLoading && categories.length === 0
  // 대표자명은 회원가입 때 받은 점주 이름을 쓴다 (입점 신청 API 에는 칸이 없어 보내지 않음)
  const { owner } = useAuth()
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  const errors: Partial<Record<keyof typeof form, string>> = {}
  if (!form.name.trim()) errors.name = '가게 이름을 입력해 주세요'
  if (!form.categoryId) errors.categoryId = '가게 카테고리를 선택해 주세요'
  if (!form.phone.trim()) errors.phone = '전화번호를 입력해 주세요'
  if (!form.address.trim()) errors.address = '주소를 입력해 주세요'
  if (!BUSINESS_NO.test(form.businessNumber)) errors.businessNumber = '000-00-00000 형식으로 입력해 주세요'
  // 최소 주문 금액·배달팁은 입점하자마자 고객 앱에 보이므로 필수 (0원도 가능: 최소주문 없음·무료 배달)
  if (!form.minOrderAmount.trim()) errors.minOrderAmount = '최소 주문 금액을 입력해 주세요 (없으면 0)'
  else if (!AMOUNT.test(form.minOrderAmount.trim())) errors.minOrderAmount = '숫자만 입력해 주세요'
  if (!form.deliveryFee.trim()) errors.deliveryFee = '배달팁을 입력해 주세요 (무료면 0)'
  else if (!AMOUNT.test(form.deliveryFee.trim())) errors.deliveryFee = '숫자만 입력해 주세요'
  const show = (key: keyof typeof form) => (submitted ? errors[key] : undefined)

  // 주소는 서버가 위경도로 바꾸고(카카오), 못 찾으면 그 문구를 그대로 보여 준다
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length > 0) return
    setSending(true)
    setServerError(null)
    try {
      await onSubmit(
        {
          name: form.name.trim(),
          // 상세 주소(층·호수)는 따로 칸이 없어 도로명 주소 뒤에 이어 붙인다 (기존 가게 데이터와 같은 형식)
          address: joinAddress(form.address, form.addressDetail),
          phone: form.phone.trim(),
          categoryId: Number(form.categoryId),
          businessNumber: form.businessNumber,
          minOrderAmount: Number(form.minOrderAmount.trim()),
          deliveryFee: Number(form.deliveryFee.trim()),
        },
        { logoUrl: image },
      )
    } catch (err) {
      setServerError(apiErrorMessage(err, '입점 신청을 보내지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setSending(false)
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
              <span>가게 카테고리</span>
              <select
                className={`input ${show('categoryId') ? 'input-error' : ''}`}
                value={form.categoryId}
                onChange={set('categoryId')}
                disabled={categoriesLoading || noCategories}
              >
                <option value="">{categoriesLoading ? '불러오는 중이에요' : noCategories ? '등록된 카테고리가 없어요' : '선택해 주세요'}</option>
                {categories.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.categoryName}
                  </option>
                ))}
              </select>
              {show('categoryId') && <span className="field-error">{show('categoryId')}</span>}
            </label>
            <TextField label="가게 전화번호" value={form.phone} onChange={set('phone')} placeholder="031-000-0000" error={show('phone')} />
            <TextField label="대표자명" value={owner?.name ?? ''} disabled placeholder="회원가입 때 입력한 이름" />
            <TextField label="사업자등록번호" value={form.businessNumber} onChange={set('businessNumber')} placeholder="000-00-00000" error={show('businessNumber')} />
            <TextField label="최소 주문 금액" value={form.minOrderAmount} onChange={set('minOrderAmount')} inputMode="numeric" placeholder="12000" suffix="원" error={show('minOrderAmount')} />
            <TextField label="배달팁" value={form.deliveryFee} onChange={set('deliveryFee')} inputMode="numeric" placeholder="3000" suffix="원" error={show('deliveryFee')} />
          </div>
          <div className="address-row">
            <TextField className="grow" label="가게 주소" value={form.address} onChange={set('address')} placeholder="주소 검색으로 도로명 주소를 골라 주세요" error={show('address')} />
            <Button type="button" variant="outline" onClick={() => setSearchingAddress(true)}>
              주소 검색
            </Button>
          </div>
          <TextField label="상세 주소 (선택)" value={form.addressDetail} maxLength={50} onChange={set('addressDetail')} placeholder="예) 2층, 101호" />
          {searchingAddress && (
            <AddressSearchModal
              onSelect={(road) => {
                setForm({ ...form, address: road })
                setSearchingAddress(false)
              }}
              onClose={() => setSearchingAddress(false)}
            />
          )}
          <div className="field">
            <span>대표 이미지</span>
            <ImagePicker label="대표 이미지" value={image} onChange={setImage} placeholder="＋ 대표 이미지" height={96} />
          </div>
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
          {noCategories && <p className="field-error">가게 카테고리가 아직 등록되지 않아 입점 신청을 할 수 없어요. 관리자에게 문의해 주세요</p>}
          {serverError && <p className="field-error">{serverError}</p>}
          <Button type="submit" className="btn-lg" disabled={sending || noCategories}>
            {sending ? '보내는 중이에요…' : '입점 신청하기'}
          </Button>
        </aside>
      </div>
    </form>
  )
}

// 신청 결과. 관리자 승인 단계가 생기기 전까지는 신청하면 바로 승인된 것으로 보여 준다 (서버도 신청 즉시 가게를 만든다)
// 가게는 준비중(PREPARING)으로 시작하니, 영업시간을 넣고 영업중으로 바꾸면 고객이 주문할 수 있다
function ApplicationPending({ name, appliedAt }: { name: string; appliedAt: string }) {
  const navigate = useNavigate()
  return (
    <div className="page center">
      <section className="card pending-card">
        <Pill tone="green">입점 완료</Pill>
        <h2>가게가 등록됐어요</h2>
        <p className="muted center-text">
          {name} · 신청일 {appliedAt}
          <br />
          지금은 준비중이에요. 메뉴를 등록하고 영업을 시작해 주세요
        </p>
        <ol className="timeline">
          <li className="done">
            <i />
            <b>신청 완료</b>
            <span>{appliedAt.slice(5)}</span>
          </li>
          <li className="done">
            <i />
            <b>서류 확인</b>
            <span>자동 확인</span>
          </li>
          <li className="done">
            <i />
            <b>승인</b>
            <span>{appliedAt.slice(5)}</span>
          </li>
        </ol>
        <div className="button-row">
          <Button variant="secondary" onClick={() => navigate('/store')}>
            가게 정보 보기
          </Button>
          <Button onClick={() => navigate('/menus/new')}>메뉴 등록하기</Button>
        </div>
      </section>
    </div>
  )
}
