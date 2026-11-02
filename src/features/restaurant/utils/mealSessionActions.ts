import type { MealSessionRead } from '../types'

export interface MealSessionActions {
  badge: string
  badgeType: 'info' | 'success' | 'warning' | 'danger'
  edit: boolean
  publish: boolean
  publishDisabled: boolean
  publishLabel: '發布' | '重新開放'
  close: boolean
  cancel: boolean
  delete: boolean
}

export function getMealSessionActions(session: MealSessionRead, nowMs: number): MealSessionActions {
  const passed = Date.parse(session.order_cutoff_at) <= nowMs
  const { status } = session
  const accepting = status === 'published' && !passed && session.is_accepting_orders
  return {
    badge:
      status === 'draft'
        ? passed
          ? '草稿・已過截止'
          : '草稿'
        : status === 'published'
          ? accepting
            ? '接單中'
            : '已截止'
          : status === 'closed'
            ? '已收單'
            : '已取消',
    badgeType:
      status === 'cancelled'
        ? 'info'
        : accepting
          ? 'success'
          : status === 'draft' && !passed
            ? 'info'
            : 'warning',
    edit: status !== 'cancelled',
    publish: status === 'draft' || status === 'closed',
    publishDisabled: passed,
    publishLabel: status === 'closed' ? '重新開放' : '發布',
    close: accepting,
    cancel: status === 'published' || status === 'closed',
    delete: status === 'draft',
  }
}
