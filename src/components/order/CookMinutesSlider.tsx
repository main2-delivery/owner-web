import type { CSSProperties } from 'react'
import { COOK_MINUTES } from '../../constants/order'

interface Props {
  value: number
  onChange: (minutes: number) => void
  disabled?: boolean
  recommended?: number // 추천 시간 위치에 작은 표시
  compact?: boolean // 주문 상세 아래 버튼 줄처럼 높이가 낮은 곳
}

// 조리 예상 시간 가로 슬라이더 (DUDU-86). 드래그 또는 키보드 ←→ 로 5분씩
export default function CookMinutesSlider({ value, onChange, disabled, recommended, compact }: Props) {
  const { min, max, step } = COOK_MINUTES
  const percent = (m: number) => ((m - min) / (max - min)) * 100
  // 채워진 부분 색칠 (range 막대 왼쪽~손잡이까지)
  const style = { '--fill': `${percent(value)}%` } as CSSProperties

  return (
    <div className={`cook-slider${compact ? ' cook-slider-compact' : ''}`}>
      <div className="cook-slider-head">
        <span className="cook-slider-label">조리 예상 시간</span>
        <strong className="cook-slider-value">{value}분</strong>
      </div>
      <div className="cook-slider-track">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          style={style}
          aria-label="조리 예상 시간(분)"
          aria-valuetext={`${value}분`}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        {recommended != null && (
          <span className="cook-slider-recommend" style={{ left: `${percent(recommended)}%` }} title={`추천 ${recommended}분`} />
        )}
      </div>
      {!compact && (
        <div className="cook-slider-scale">
          <span>{min}분</span>
          <span>{max}분</span>
        </div>
      )}
    </div>
  )
}
