import { createMockStore, useMockStore } from '../../utils/mockStore'
import { storeApi } from '../../api/store/storeApi'
import { MOCK_BUSINESS_HOURS, MOCK_HOLIDAYS } from '../../mocks/store'
import { useCurrentStore, useStore } from './useCurrentStore'
import type { BusinessHour, Holiday, StoreCreateRequest, StoreDetail } from '../../types/store'

// 가게 정보·영업 상태·입점 신청은 owner-server(storeApi)와 연동한다.
// 요일별 영업시간·휴무일은 백엔드 API가 없어 아직 목업
const hours = createMockStore<BusinessHour[]>(MOCK_BUSINESS_HOURS)
const holidays = createMockStore<Holiday[]>(MOCK_HOLIDAYS)
const autoSwitch = createMockStore(true)

export function useStoreInfo() {
  const { store, setStore } = useStore()
  return {
    store,
    // 서버에 없는 값(소개·포장 할인)은 화면에만 남긴다
    save: async (next: StoreDetail) => {
      const saved = await storeApi.updateStore(next.storeId, {
        phone: next.phone ?? '',
        openTime: next.openTime,
        closeTime: next.closeTime,
        minOrderAmount: next.minOrderAmount,
        deliveryFee: next.deliveryFee,
        deliveryRadiusM: next.deliveryRadiusM,
        logoUrl: next.logoUrl,
      })
      setStore({ ...next, ...saved })
    },
  }
}

export function useBusinessHours() {
  return {
    hours: useMockStore(hours),
    holidays: useMockStore(holidays),
    autoSwitch: useMockStore(autoSwitch),
    setHours: hours.set,
    setAutoSwitch: autoSwitch.set,
    addHoliday: (date: string, memo: string) => holidays.set((prev) => [...prev, { id: Date.now(), date, memo }]),
    removeHoliday: (id: number) => holidays.set((prev) => prev.filter((h) => h.id !== id)),
  }
}

// 입점 신청: 가게를 만들고 나면 그 가게를 "지금 관리 중인 가게"로 다시 불러온다
export function useStoreApplication() {
  const { reload } = useCurrentStore()
  return {
    apply: async (req: StoreCreateRequest) => {
      await storeApi.apply(req)
      await reload()
    },
  }
}
