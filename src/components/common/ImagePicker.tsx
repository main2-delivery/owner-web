import { useEffect, useRef, useState } from 'react'
import axios from 'axios'
import { imageApi } from '../../api/image/imageApi'
import { apiErrorMessage } from '../../utils/apiError'

interface Props {
  label: string
  value: string | null // 이미지 주소 (서버 주소 또는 미리보기)
  onChange: (url: string | null) => void
  placeholder?: string
  height?: number
}

const MAX_BYTES = 5 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'] // 서버(DUDU-18)가 받는 형식

// 이미지 고르기 → owner-server 에 올리고 받은 공개 주소(imageUrl)를 넘긴다.
// 서버에 연결하지 못하면(목업) 브라우저 미리보기 주소(blob:)만 쓴다. blob: 주소는 저장할 때 서버로 보내지 않는다
export default function ImagePicker({ label, value, onChange, placeholder = '이미지', height = 200 }: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [objectUrl, setObjectUrl] = useState<string | null>(null)

  useEffect(() => () => {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  }, [objectUrl])

  const pick = async (file: File | undefined) => {
    if (!file) return
    if (!TYPES.includes(file.type)) return setError('JPG·PNG·WEBP·GIF 파일만 올릴 수 있어요')
    if (file.size > MAX_BYTES) return setError('5MB 이하 이미지만 올릴 수 있어요')
    setError(null)
    setUploading(true)
    try {
      onChange(await imageApi.upload(file))
    } catch (e) {
      // 서버 응답이 없으면(꺼져 있음) 미리보기만, 서버가 거절하면 그 문구를 보여 준다
      if (axios.isAxiosError(e) && !e.response) {
        const url = URL.createObjectURL(file)
        setObjectUrl(url)
        onChange(url)
      } else {
        setError(apiErrorMessage(e, '이미지를 올리지 못했어요. 잠시 후 다시 시도해 주세요'))
      }
    } finally {
      setUploading(false)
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
        {uploading && <strong>올리는 중이에요…</strong>}
        {!value && !uploading && (
          <>
            <strong>{placeholder}</strong>
            <span>클릭하거나 끌어와서 올려주세요 · JPG·PNG·WEBP·GIF, 5MB 이하</span>
          </>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={TYPES.join(',')}
        hidden
        onChange={(e) => {
          void pick(e.target.files?.[0])
          e.target.value = '' // 같은 파일을 다시 골라도 동작하게
        }}
      />
      {error && <span className="field-error">{error}</span>}
    </div>
  )
}
