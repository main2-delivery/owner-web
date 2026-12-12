import { useState } from 'react'
import Modal from './Modal'
import Button from './Button'
import { addressApi, type AddressCandidate } from '../../api/address/addressApi'
import { apiErrorMessage } from '../../utils/apiError'

interface Props {
  onSelect: (roadAddress: string) => void
  onClose: () => void
}

// 도로명 주소 검색 창 (입점 신청·가게 정보 공통). 카카오 주소·장소 검색 후보에서 하나를 고르면 도로명 주소를 돌려준다
// 층·호수 같은 상세 주소는 고른 뒤 화면의 "상세 주소" 칸에 따로 적는다 (저장할 때 주소 뒤에 이어 붙임)
export default function AddressSearchModal({ onSelect, onClose }: Props) {
  const [keyword, setKeyword] = useState('')
  const [results, setResults] = useState<AddressCandidate[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 입점 신청 화면은 전체가 <form> 이라 여기서는 form 을 쓰지 않는다 (form 안의 form 금지). Enter·검색 버튼으로 검색
  const search = async () => {
    if (!keyword.trim()) return setError('도로명·건물명·지번을 입력해 주세요')
    setLoading(true)
    setError(null)
    try {
      setResults(await addressApi.search(keyword.trim()))
    } catch (err) {
      setError(apiErrorMessage(err, '주소를 검색하지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Modal width={520}>
      <h3 className="modal-title">주소 검색</h3>
      <div className="address-search-form">
        <input
          className="input"
          autoFocus
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault() // 바깥 입점 신청 form 이 제출되지 않게
              void search()
            }
          }}
          placeholder="예) 평촌대로 223, 인덕원역, 호계동 1039"
        />
        <Button type="button" disabled={loading} onClick={() => void search()}>
          {loading ? '검색 중…' : '검색'}
        </Button>
      </div>
      {error && <p className="field-error">{error}</p>}
      {results && results.length === 0 && <p className="muted center-text">검색 결과가 없어요. 도로명과 건물번호로 다시 검색해 보세요</p>}
      {results && results.length > 0 && (
        <ul className="address-results">
          {results.map((r) => (
            <li key={`${r.roadAddress}|${r.buildingName}`}>
              <button type="button" onClick={() => onSelect(r.roadAddress)}>
                <b>{r.roadAddress}</b>
                {r.buildingName && <span> {r.buildingName}</span>}
                {r.jibun && r.jibun !== r.roadAddress && <small className="muted">지번 {r.jibun}</small>}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="modal-footer">
        <Button type="button" variant="secondary" onClick={onClose}>
          닫기
        </Button>
      </div>
    </Modal>
  )
}
