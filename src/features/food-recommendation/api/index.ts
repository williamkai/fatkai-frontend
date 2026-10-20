import request from '@/core/http/request'
import { RECOMMEND_TIMEOUT_MS } from '../constants'
import type { FoodRecommendationRequest, FoodRecommendationResult } from '../types'

export const foodRecommendationAPI = {
  recommend: (data: FoodRecommendationRequest) =>
    request.post<FoodRecommendationResult>('/v1/food-recommendations', data, {
      timeout: RECOMMEND_TIMEOUT_MS,
    }),
}
