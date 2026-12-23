import { client } from '../client'
import type { ApiResponse } from '../../types/common'

// 시연 배속 (DUDU-58). 1이면 실제 속도, 20이면 조리 15분이 실제 45초
export interface SimulationSpeedResponse {
  speed: number
}

// 조회는 점주 누구나 (/api/owner/simulation/speed), 변경은 관리자만 (/api/owner/admin/simulation/speed)
export const simulationApi = {
  get: () => client.get<ApiResponse<SimulationSpeedResponse>>('/owner/simulation/speed').then((r) => r.data.data.speed),
  change: (speed: number) =>
    client
      .put<ApiResponse<SimulationSpeedResponse>>('/owner/admin/simulation/speed', { speed })
      .then((r) => r.data.data.speed),
}
