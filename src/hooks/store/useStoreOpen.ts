import { createContext, useContext } from 'react'

// 상단 바의 영업 켜기/끄기. 주문판처럼 여러 화면이 함께 쓴다 (OwnerLayout 이 가게 status 로 제공)
export interface StoreOpenState {
  isOpen: boolean
  setIsOpen: (open: boolean) => Promise<void> | void
}

export const StoreOpenContext = createContext<StoreOpenState>({ isOpen: false, setIsOpen: () => {} })

export const useStoreOpen = () => useContext(StoreOpenContext)
