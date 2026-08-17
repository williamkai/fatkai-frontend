import request from '@/core/http/request'

import type {
  AppOptionsNotificationSummary,
  PushSubscriptionCreate,
  PushSubscriptionRead,
} from '../types'

export const pushSubscriptionAPI = {
  getOptions: () => {
    return request.get<AppOptionsNotificationSummary>('/v1/options/')
  },

  subscribe: (data: PushSubscriptionCreate) => {
    return request.post<PushSubscriptionRead>('/v1/notifications/subscriptions', data)
  },

  unsubscribe: (endpoint: string) => {
    return request.delete<boolean>('/v1/notifications/subscriptions', { params: { endpoint } })
  },
}
