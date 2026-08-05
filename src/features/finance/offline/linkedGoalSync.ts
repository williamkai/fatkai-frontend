/**
 * 對照後端 `app/features/finance/utils/linked_goal_sync.py::build_linked_goal_sync_update`，逐行 port。
 * `current_amount`／`status` 不是獨立儲存的真值，是每次讀取時從連結帳戶的即時餘額重新推導
 * （除了 archived 是使用者手動設定、不會被自動推翻）——呼叫端只做「純讀取覆算」，不寫回 Dexie。
 */
import { roundHalfUp } from '@/core/utils/numeric'
import type { GoalStatus } from '../types'

export interface LinkedGoalSyncUpdate {
  currentAmount: number
  status: GoalStatus
}

export function buildLinkedGoalSyncUpdate(
  currentBalance: number,
  targetAmount: number,
  currentStatus: GoalStatus,
): LinkedGoalSyncUpdate {
  const roundedBalance = roundHalfUp(currentBalance, 2)

  if (currentStatus === 'archived') {
    return { currentAmount: roundedBalance, status: 'archived' }
  }
  if (roundedBalance >= targetAmount && currentStatus === 'active') {
    return { currentAmount: roundedBalance, status: 'completed' }
  }
  if (roundedBalance < targetAmount && currentStatus === 'completed') {
    return { currentAmount: roundedBalance, status: 'active' }
  }
  return { currentAmount: roundedBalance, status: currentStatus }
}

/** 對照後端 GoalRead.progress_percentage：round(current/target*100, 1)，clamp 在 [0,100] */
export function computeGoalProgressPercentage(currentAmount: number, targetAmount: number): number {
  if (targetAmount <= 0) return 0
  const pct = roundHalfUp((currentAmount / targetAmount) * 100, 1)
  return Math.min(100, Math.max(0, pct))
}
