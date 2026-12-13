import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import PageHeader from '../../components/common/PageHeader'
import TextField from '../../components/common/TextField'
import Button from '../../components/common/Button'
import ImagePicker from '../../components/common/ImagePicker'
import Toast from '../../components/common/Toast'
import { useStoreInfo } from '../../hooks/store/useStoreInfo'
import { useStoreCategories } from '../../hooks/store/useStoreCategories'
import AddressSearchModal from '../../components/common/AddressSearchModal'
import { joinAddress, splitAddress } from '../../utils/address'
import { apiErrorMessage } from '../../utils/apiError'
import type { StoreDetail } from '../../types/store'

const toNumber = (v: string) => Number(v.replace(/[^\d]/g, '')) || 0
// <input type="time"> 의 HH:mm 을 서버 LocalTime(HH:mm:ss)으로. 비우면 null
const toTime = (v: string) => (v ? `${v}:00` : null)

// OWN-13: 가게 정보. storeApi.getStore / updateStore (PUT /api/owner/stores/{id})
// 이름·카테고리·주소는 storeApi.updateBasicInfo (PATCH .../basic-info). 지금은 점주가 바로 바꾸고, 관리자 승인은 관리자 페이지가 생기면 연결
export default function StoreInfoPage() {
  const { source, store, save } = useStoreInfo()
  if (source === 'loading') return <div className="page center muted">가게 정보를 불러오는 중이에요</div>
  // 가게가 바뀌면 입력 중이던 값을 새로 시작한다
  return <StoreInfoForm key={store.storeId} store={store} save={save} />
}

// 저장된 가게를 입력칸 값으로: 주소는 "도로명 주소 / 상세 주소" 두 칸으로 나눠 보여 준다 (DB 는 한 칸, 저장할 때 다시 합침)
const toForm = (s: StoreDetail) => {
  const { road, detail } = splitAddress(s.address)
  return { draft: { ...s, address: road }, detail }
}

function StoreInfoForm({ store, save }: { store: StoreDetail; save: (next: StoreDetail) => Promise<StoreDetail> }) {
  const [draft, setDraft] = useState(() => toForm(store).draft)
  const [addressDetail, setAddressDetail] = useState(() => toForm(store).detail)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const closeToast = useCallback(() => setToast(null), [])
  const { categories, loading: categoriesLoading } = useStoreCategories()
  const [searchingAddress, setSearchingAddress] = useState(false)
  // 두 칸을 합친 주소로 서버 값과 비교
  const current = { ...draft, address: joinAddress(draft.address, addressDetail) }
  const dirty = JSON.stringify(current) !== JSON.stringify(store)
  const resetTo = (s: StoreDetail) => {
    const form = toForm(s)
    setDraft(form.draft)
    setAddressDetail(form.detail)
  }
  // 이름·주소는 비우면 저장하지 않는다 (서버도 400)
  const basicError = !draft.name.trim() ? '가게 이름을 입력해 주세요' : !draft.address.trim() ? '가게 주소를 입력해 주세요' : null

  return (
    <div className="page">
      <PageHeader title="가게 정보" description="고객 앱 가게 화면에 그대로 보여요">
        <Link className="link-muted" to="/store/apply">
          입점 신청
        </Link>
        <Button
          variant="secondary"
          disabled={!dirty}
          onClick={() => resetTo(store)}
        >
          취소
        </Button>
        <Button
          disabled={!dirty || saving}
          onClick={async () => {
            if (basicError) return setToast(basicError)
            setSaving(true)
            try {
              // 저장 뒤에는 서버가 돌려준 값으로 입력칸을 다시 채운다 (화면과 DB가 어긋나지 않게)
              resetTo(await save(current))
              setToast('가게 정보를 저장했어요')
            } catch (e) {
              setToast(apiErrorMessage(e))
            } finally {
              setSaving(false)
            }
          }}
        >
          저장
        </Button>
      </PageHeader>
      {/* 내용(주소 두 줄·가게 소개)이 화면보다 길어질 수 있어 높이를 고정하지 않는다 → 카드가 내용만큼 늘고 아래 여백이 생김, 페이지가 스크롤 */}
      <div className="row">
        <section className="card w-380">
          <h3>대표 이미지</h3>
          <ImagePicker label="대표 이미지" value={draft.logoUrl} onChange={(logoUrl) => setDraft({ ...draft, logoUrl })} placeholder={`${draft.name} 대표 사진`} />
          <p className="muted">정사각형 이미지를 권장해요. 고객 앱 가게 목록과 가게 화면 위쪽에 보여요.</p>
        </section>
        <section className="card grow">
          <h3>기본 정보</h3>
          <div className="form-grid cols-2">
            <TextField label="가게 이름" value={draft.name} maxLength={100} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <TextField label="가게 전화번호" value={draft.phone ?? ''} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
            <TextField label="최소 주문 금액" suffix="원" inputMode="numeric" value={draft.minOrderAmount.toLocaleString()} onChange={(e) => setDraft({ ...draft, minOrderAmount: toNumber(e.target.value) })} />
            <TextField label="배달팁" suffix="원" inputMode="numeric" value={draft.deliveryFee.toLocaleString()} onChange={(e) => setDraft({ ...draft, deliveryFee: toNumber(e.target.value) })} />
            {/* 2칸 격자에서 한 줄을 다 써서 아래 여는·닫는 시간이 나란히 오게 */}
            <label className="field span-all">
              <span>가게 카테고리</span>
              <select
                className="input"
                value={draft.categoryId ?? ''}
                disabled={categoriesLoading || categories.length === 0}
                onChange={(e) => {
                  const picked = categories.find((c) => c.categoryId === Number(e.target.value))
                  if (picked) setDraft({ ...draft, categoryId: picked.categoryId, categoryName: picked.categoryName })
                }}
              >
                {draft.categoryId == null && <option value="">선택해 주세요</option>}
                {categories.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.categoryName}
                  </option>
                ))}
              </select>
            </label>
            {/* 영업을 시작하려면 여는·닫는 시간이 있어야 한다 (서버 STORE_OPEN_REQUIREMENTS_NOT_MET). 요일별 영업시간은 영업시간 화면(백엔드 미구현) */}
            <TextField label="여는 시간" type="time" value={draft.openTime?.slice(0, 5) ?? ''} onChange={(e) => setDraft({ ...draft, openTime: toTime(e.target.value) })} />
            <TextField label="닫는 시간" type="time" value={draft.closeTime?.slice(0, 5) ?? ''} onChange={(e) => setDraft({ ...draft, closeTime: toTime(e.target.value) })} />
          </div>
          <div className="address-row">
            <TextField className="grow" label="가게 주소" value={draft.address} maxLength={255} placeholder="주소 검색으로 도로명 주소를 골라 주세요" onChange={(e) => setDraft({ ...draft, address: e.target.value })} />
            <Button type="button" variant="outline" onClick={() => setSearchingAddress(true)}>
              주소 검색
            </Button>
          </div>
          <TextField label="상세 주소 (선택)" value={addressDetail} maxLength={50} placeholder="예) 2층, 101호" onChange={(e) => setAddressDetail(e.target.value)} />
          <p className="muted">주소를 바꾸면 고객 앱의 가게 위치와 배달 가능한 동네도 함께 바뀌어요. 상세 주소는 주소 뒤에 이어서 저장돼요.</p>
          {searchingAddress && (
            <AddressSearchModal
              onSelect={(road) => {
                setDraft({ ...draft, address: road })
                setAddressDetail('') // 예전 주소의 층·호수가 새 주소에 남지 않게
                setSearchingAddress(false)
              }}
              onClose={() => setSearchingAddress(false)}
            />
          )}
          <label className="field">
            <span>가게 소개</span>
            <textarea className="input textarea" rows={3} maxLength={500} value={draft.description ?? ''} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
          </label>
          <label className="field">
            <span>가게 알림</span>
            <textarea
              className="input textarea"
              rows={3}
              maxLength={1000}
              placeholder="예) 12월 31일은 오후 6시까지만 영업해요"
              value={draft.notice ?? ''}
              onChange={(e) => setDraft({ ...draft, notice: e.target.value })}
            />
          </label>
          <p className="muted">가게 소개는 500자, 가게 알림은 1,000자까지 쓸 수 있어요. 비우고 저장하면 지워져요.</p>
        </section>
      </div>
      {toast && <Toast message={toast} onClose={closeToast} />}
    </div>
  )
}
