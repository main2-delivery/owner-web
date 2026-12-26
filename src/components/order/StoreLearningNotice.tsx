import { useEffect, useState } from 'react'
import { kitchenApi } from '../../api/kitchen/kitchenApi'
import { useCurrentStore } from '../../hooks/store/useCurrentStore'
import Modal from '../common/Modal'
import Button from '../common/Button'
import '../admin/storeLearning.css'

const CHECK_MS = 15000
// 매장·출처(실제/시연)별로 한 번만. 버전이 바뀌는 재학습마다 다시 띄우지 않음 ("최초 적용 시 1회")
const seenKey = (storeId: number, source: string) => `ddip.cooking.store-learned.v1.${storeId}.${source}`

// 우리 가게 조리시간 업데이트 안내 (DUDU-116 매장별 학습)
// 서버가 매장 모델을 실제로 적용(ACTIVE)했을 때만 띄움. 학습 실패·교체 기준 미달이면 띄우지 않음
export default function StoreLearningNotice({ hidden }: { hidden: boolean }) {
  const { source, store } = useCurrentStore()
  const storeId = store.storeId
  const [notice, setNotice] = useState<{ storeId: number; key: string } | null>(null)

  useEffect(() => {
    if (source !== 'api' || !storeId) return
    let closed = false
    let timer: number | undefined
    const check = async () => {
      try {
        const s = await kitchenApi.learning(storeId)
        if (closed) return
        const key = seenKey(storeId, s.source)
        const active = s.storeId === storeId && s.learned && s.version && s.activatedAt
        setNotice(active && !localStorage.getItem(key) ? { storeId, key } : null)
      } catch {
        // 학습 상태 조회가 실패해도 주문판은 그대로 (안내만 다음 확인 때)
      } finally {
        if (!closed) timer = window.setTimeout(check, CHECK_MS)
      }
    }
    void check()
    return () => {
      closed = true
      window.clearTimeout(timer)
    }
  }, [source, storeId])

  if (hidden || !notice || notice.storeId !== storeId) return null
  return (
    <Modal width={440}>
      <div className="store-learning-notice">
        <h3>우리 매장의 AI 조리시간 학습이 완료되었습니다.</h3>
        <p>
          매장의 실제 조리 완료 데이터를 바탕으로
          <br />
          맞춤형 조리시간 예측 모델이 적용되었습니다.
        </p>
        <p>
          이제 주문을 수락하면 AI가 예상 조리시간을
          <br />
          자동으로 설정합니다.
        </p>
        <Button
          block
          onClick={() => {
            localStorage.setItem(notice.key, '1')
            setNotice(null)
          }}
        >
          확인
        </Button>
      </div>
    </Modal>
  )
}
