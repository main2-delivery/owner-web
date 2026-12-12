import axios from 'axios'
import { useEffect } from 'react'
import { createMockStore, useMockStore } from '../../utils/mockStore'
import { storeApi } from '../../api/store/storeApi'
import { MOCK_BUSINESS_HOURS, MOCK_CLOSURES } from '../../mocks/store'
import { resetCurrentStore, useCurrentStore } from './useCurrentStore'
import type { BusinessHour, StoreClosure, StoreClosureRequest, StoreCreateRequest, StoreDetail } from '../../types/store'

// 가게 정보·소개·알림·입점 신청·임시 휴무는 owner-server(storeApi)와 연동한다. 요일별 영업시간은 아직 목업
const hours = createMockStore<BusinessHour[]>(MOCK_BUSINESS_HOURS)
const closures = createMockStore<StoreClosure[]>([])
const closuresLoading = createMockStore(true)
let closuresKey: string | null = null
const autoSwitch = createMockStore(true)
// 입점 신청 결과. null 이면 아직 신청 전
const application = createMockStore<(StoreCreateRequest & { appliedAt: string }) | null>(null)

export function useStoreInfo() {
  const { source, store, setStore } = useCurrentStore()
  return {
    source,
    store,
    // 이름·카테고리·주소가 바뀌었으면 기본 정보 수정(PATCH)을 먼저 보낸다. 주소를 못 찾으면 여기서 멈춰서 나머지도 저장하지 않는다
    // 저장된 가게(서버 값)를 돌려줘서 화면이 입력칸을 서버 값으로 다시 채우게 한다
    save: async (next: StoreDetail): Promise<StoreDetail> => {
      if (source !== 'api') {
        setStore(next)
        return next
      }
      const basicChanged =
        next.name !== store.name || next.categoryId !== store.categoryId || next.address !== store.address
      let basic: Partial<StoreDetail> = {}
      if (basicChanged && next.categoryId != null) {
        basic = await storeApi.updateBasicInfo(next.storeId, {
          name: next.name,
          categoryId: next.categoryId,
          address: next.address,
        })
      }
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
      // 가게 소개·알림은 따로 저장한다 (바뀐 경우만)
      let notice: Partial<StoreDetail> = {}
      if ((next.description ?? '') !== (store.description ?? '') || (next.notice ?? '') !== (store.notice ?? '')) {
        notice = await storeApi.updateNotice(next.storeId, { description: next.description ?? '', notice: next.notice ?? '' })
      }
      const merged = { ...next, ...basic, ...saved, ...notice }
      setStore(merged)
      return merged
    },
  }
}

export function useBusinessHours() {
  return {
    hours: useMockStore(hours),
    autoSwitch: useMockStore(autoSwitch),
    setHours: hours.set,
    setAutoSwitch: autoSwitch.set,
  }
}

const byStart = (a: StoreClosure, b: StoreClosure) => a.startAt.localeCompare(b.startAt)

// 임시 휴무 (DUDU-98). 서버가 기간 겹침·최대 30일·사유 길이를 검사하고, 끝난 휴무는 목록에서 뺀다
export function useStoreClosures() {
  const { source, store, setStore } = useCurrentStore()
  const list = useMockStore(closures)
  const loading = useMockStore(closuresLoading) || source === 'loading'

  useEffect(() => {
    if (source === 'loading') return
    const key = `${source}:${store.storeId}`
    if (closuresKey === key) return
    closuresKey = key
    if (source === 'mock') {
      closures.set(MOCK_CLOSURES)
      closuresLoading.set(false)
      return
    }
    closuresLoading.set(true)
    storeApi
      .getClosures(store.storeId)
      .then((data) => closures.set(data))
      .catch(() => {
        closuresKey = null
      })
      .finally(() => closuresLoading.set(false))
  }, [source, store.storeId])

  return {
    closures: list,
    loading,
    create: async (req: StoreClosureRequest) => {
      const saved =
        source === 'api'
          ? await storeApi.createClosure(store.storeId, req)
          : { closureId: Date.now(), ...req, active: false }
      closures.set((prev) => [...prev, saved].sort(byStart))
      if (saved.active) setStore({ ...store, activeClosure: saved }) // 상단 바 "임시 휴무 중" 바로 반영
    },
    // 진행 중이면 지금 끝내고, 시작 전이면 취소한다. 어느 쪽이든 목록에서 빠진다
    end: async (closureId: number) => {
      if (source === 'api') await storeApi.endClosure(store.storeId, closureId)
      closures.set((prev) => prev.filter((c) => c.closureId !== closureId))
      if (store.activeClosure?.closureId === closureId) setStore({ ...store, activeClosure: null })
    },
  }
}

export function useStoreApplication() {
  return {
    application: useMockStore(application),
    // 입점 신청 (POST /owner/stores, DUDU-17). 서버는 신청 즉시 가게를 만든다(관리자 승인 단계 전이라 바로 승인으로 취급)
    // 가게가 아직 없는 새 점주도 반드시 서버로 보낸다. 서버에 아예 연결되지 않을 때만 화면 안에서 신청 완료로 보여 준다
    // 최소 주문 금액·배달팁은 신청 한 번에 저장된다. 대표 이미지만 가게 ID가 있어야 해서 만든 뒤 가게 수정으로 저장한다
    apply: async (req: StoreCreateRequest, extra: { logoUrl: string | null }) => {
      let storeId: number | null = null
      try {
        storeId = (await storeApi.apply(req)).storeId
      } catch (e) {
        if (!axios.isAxiosError(e) || e.response) throw e // 서버가 거절한 것은 화면에 그 문구를 보여 준다
      }
      if (storeId != null) {
        const logoUrl = extra.logoUrl?.startsWith('blob:') ? null : extra.logoUrl
        if (logoUrl) {
          const created = await storeApi.getStore(storeId)
          await storeApi.updateStore(storeId, {
            phone: created.phone ?? req.phone,
            openTime: created.openTime,
            closeTime: created.closeTime,
            minOrderAmount: created.minOrderAmount,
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
