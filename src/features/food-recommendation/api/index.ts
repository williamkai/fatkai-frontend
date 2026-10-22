import request from '@/core/http/request'
import type { PaginatedData } from '@/core/types'
import { RECOMMEND_TIMEOUT_MS } from '../constants'
import type {
  BlocklistBatchResult,
  BlocklistItem,
  BlocklistQueryParams,
  FoodRecommendationRequest,
  FoodRecommendationResult,
} from '../types'

const BLOCKLIST_URL = '/v1/food-recommendations/blocklist'

export const foodRecommendationAPI = {
  recommend: (data: FoodRecommendationRequest) =>
    request.post<FoodRecommendationResult>('/v1/food-recommendations', data, {
      timeout: RECOMMEND_TIMEOUT_MS,
    }),
}

/** 推薦黑名單（歸屬 FOOD_RECOMMENDATION 模組）；批次移除用 POST，因為 DELETE 帶本文在部分代理不被支援 */
export const recommendationBlocklistAPI = {
  list: (params: BlocklistQueryParams) =>
    request.get<PaginatedData<BlocklistItem>>(BLOCKLIST_URL, { params }),
  add: (foodItemId: number) => request.post<boolean>(BLOCKLIST_URL, { food_item_id: foodItemId }),
  addMany: (foodItemIds: number[]) =>
    request.post<BlocklistBatchResult>(`${BLOCKLIST_URL}/batch`, { food_item_ids: foodItemIds }),
  remove: (foodItemId: number) => request.delete<boolean>(`${BLOCKLIST_URL}/${foodItemId}`),
  removeMany: (foodItemIds: number[]) =>
    request.post<BlocklistBatchResult>(`${BLOCKLIST_URL}/batch-remove`, {
      food_item_ids: foodItemIds,
    }),
}
