import { useRef, useState } from 'react'
import { imageApi } from '../../api/image/imageApi'
import { apiErrorMessage } from '../../utils/apiError'

interface Props {
  label: string
  value: string | null // 서버 이미지 주소
  onChange: (url: string | null) => void
  placeholder?: string
  height?: number
}

// owner-server ImageService 와 같은 제한 (jpg·png·webp·gif, 5MB)
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_BYTES = 5 * 1024 * 1024

// 이미지 고르기 → 바로 업로드(POST /api/owner/images) → 받은 주소를 onChange 로 넘긴다.
// 실제 저장(가게 logoUrl · 메뉴 imageUrl)은 각 화면의 저장 버튼에서 한다
export default function ImagePicker({ label, value, onChange, placeholder = '이미지', height = 200 }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const pick = async (file: File | undefined) => {
    if (!file || uploading) return
    if (!TYPES.includes(file.type)) return setError('JPG·PNG·WEBP·GIF 파일만 올릴 수 있어요')
    if (file.size > MAX_BYTES) return setError('5MB 이하 이미지만 올릴 수 있어요')
    setError(null)
    setUploading(true)
    try {
      onChange(await imageApi.upload(file))
    } catch (e) {
      setError(apiErrorMessage(e, '이미지를 올리지 못했어요. 잠시 후 다시 시도해 주세요'))
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="image-picker">
      <button
        type="button"
        className="image-slot"
        style={{ height, backgroundImage: value ? `url(${value})` : undefined }}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault()
          void pick(e.dataTransfer.files[0])
        }}
        disabled={uploading}
        aria-label={`${label} 고르기`}
      >
        {uploading ? (
          <strong>올리는 중…</strong>
        ) : (
          !value && (
            <>
              <strong>{placeholder}</strong>
              <span>클릭하거나 끌어와서 올려주세요 · JPG·PNG·WEBP·GIF, 5MB 이하</span>
            </>
          )
        )}
      </button>
      <input ref={inputRef} type="file" accept={TYPES.join(',')} hidden onChange={(e) => void pick(e.target.files?.[0])} />
      {value && !uploading && (
        <button type="button" className="link-muted" onClick={() => onChange(null)}>
          사진 빼기
        </button>
      )}
      {error && <span className="field-error">{error}</span>}
    </div>
  )
}
