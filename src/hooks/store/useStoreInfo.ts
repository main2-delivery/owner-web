import axios from 'axios'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { storeApi } from '../../api/store/storeApi'
import { MOCK_BUSINESS_HOURS, MOCK_HOLIDAYS } from '../../mocks/store'
import { resetCurrentStore, useCurrentStore } from './useCurrentStore'
import type { BusinessHour, Holiday, StoreCreateRequest, StoreDetail } from '../../types/store'

// 가게 정보·입점 신청은 owner-server(storeApi)와 연동한다. 영업시간·휴무일은 아직 목업
const hours = createMockStore<BusinessHour[]>(MOCK_BUSINESS_HOURS)
const holidays = createMockStore<Holiday[]>(MOCK_HOLIDAYS)
const autoSwitch = createMockStore(true)
// 입점 신청 결과. null 이면 아직 신청 전
const application = createMockStore<(StoreCreateRequest & { appliedAt: string }) | null>(null)

export function useStoreInfo() {
  const { source, store, setStore } = useCurrentStore()
  return {
    source,
    store,
    // 서버에 없는 값(소개·포장 할인)은 화면에만 남긴다
    save: async (next: StoreDetail) => {
      if (source !== 'api') return setStore(next)
      const saved = await storeApi.updateStore(next.storeId, {
        phone: next.phone ?? '',
        openTime: next.openTime,
        closeTime: next.closeTime,
        minOrderAmount: next.minOrderAmount,
        deliveryFee: next.deliveryFee,
        deliveryRadiusM: next.deliveryRadiusM,
        // 서버가 꺼져 있을 때 생긴 blob: 미리보기 주소는 서버에 보내지 않는다
        logoUrl: next.logoUrl?.startsWith('blob:') ? store.logoUrl : next.logoUrl,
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

export function useStoreApplication() {
  return {
    application: useMockStore(application),
    // 입점 신청 (POST /owner/stores, DUDU-17). 서버는 신청 즉시 가게를 만든다(관리자 승인 단계 전이라 바로 승인으로 취급)
    // 가게가 아직 없는 새 점주도 반드시 서버로 보낸다. 서버에 아예 연결되지 않을 때만 화면 안에서 신청 완료로 보여 준다
    // 신청 API 에 없는 최소 주문 금액·대표 이미지는 만든 뒤 가게 수정으로 저장한다
    apply: async (req: StoreCreateRequest, extra: { minOrderAmount: number | null; logoUrl: string | null }) => {
      let storeId: number | null = null
      try {
        storeId = (await storeApi.apply(req)).storeId
      } catch (e) {
        if (!axios.isAxiosError(e) || e.response) throw e // 서버가 거절한 것은 화면에 그 문구를 보여 준다
      }
      if (storeId != null) {
        const logoUrl = extra.logoUrl?.startsWith('blob:') ? null : extra.logoUrl
        if (extra.minOrderAmount != null || logoUrl) {
          const created = await storeApi.getStore(storeId)
          await storeApi.updateStore(storeId, {
            phone: created.phone ?? req.phone,
            openTime: created.openTime,
            closeTime: created.closeTime,
            minOrderAmount: extra.minOrderAmount ?? created.minOrderAmount,
            deliveryFee: created.deliveryFee,
            deliveryRadiusM: created.deliveryRadiusM,
            logoUrl: logoUrl ?? created.logoUrl,
          })
        }
        // 다음 화면부터 방금 만든 가게를 다시 불러온다 (가게가 없던 새 점주는 목업에서 실제 가게로 바뀜)
        resetCurrentStore()
      }
      const now = new Date()
      const pad = (n: number) => String(n).padStart(2, '0')
      application.set({
        ...req,
        appliedAt: `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
      })
    },
  }
}
