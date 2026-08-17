export interface PushSubscriptionCreate {
  endpoint: string
  p256dh: string
  auth: string
  user_agent?: string | null
}

export interface PushSubscriptionRead {
  id: number
  endpoint: string
  user_agent: string | null
  created_at: string
}

/** GET /v1/options 回應中僅本 feature 需要的子集，其餘欄位（如 finance）不在此宣告 */
export interface AppOptionsNotificationSummary {
  notification: {
    vapid_public_key: string | null
  }
}
