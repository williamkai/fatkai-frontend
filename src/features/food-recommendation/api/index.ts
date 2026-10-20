import request from '@/core/http/request'
import type { FoodRecommendationRequest, FoodRecommendationResult } from '../types'

export const foodRecommendationAPI = {
  recommend: (data: FoodRecommendationRequest) =>
    request.post<FoodRecommendationResult>('/v1/food-recommendations', data),
}
