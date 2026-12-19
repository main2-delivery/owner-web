import { useState } from 'react'
import { apiErrorMessage } from '../../utils/apiError'

// 서버 요청을 보내는 모달 공통: 보내는 동안 버튼을 막고, 실패하면 서버 문구를 보여 준다
export function useSubmit() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (action: () => Promise<void>, fallback: string) => {
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(apiErrorMessage(e, fallback))
      setBusy(false)
    }
  }
  return { busy, error, run }
}
