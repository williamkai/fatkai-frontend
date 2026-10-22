/**
 * 換帳號登入時保護前一位使用者的本機資料（S8）：偵測到前一位在這台裝置還有未同步／僅存本機的資料，
 * 先跳確認；使用者取消就撤銷剛建立的登入 session，本機資料與記錄的擁有者都維持原狀。
 */
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import type { UnsyncedLocalDataSummary } from '@/offline/storage/localMirrorOwnership'
import { authAPI } from '../api'

export async function confirmLocalDataWipe(summary: UnsyncedLocalDataSummary): Promise<boolean> {
  try {
    await ElMessageBox.confirm(
      `這台裝置上另一個帳號還有 ${summary.total} 筆尚未同步或僅存在本機的資料。` +
        '用不同帳號登入會永久刪除這些資料，且無法復原。' +
        '若要保留，請先取消，改用原本的帳號登入並完成同步。',
      '登入將清除這台裝置上的本機資料',
      {
        confirmButtonText: '清除並登入',
        cancelButtonText: '取消登入',
        type: 'warning',
        distinguishCancelAndClose: true,
        confirmButtonClass: 'el-button--danger',
      },
    )
    return true
  } catch (error: unknown) {
    if (error === 'cancel' || error === 'close') return false
    throw error
  }
}

/** 使用者在換帳號確認中選擇取消：登入 API 已成功並寫入 Cookie，必須請伺服器撤銷這個 session，
 *  否則使用者會停在「Cookie 有效但前端未登入」的狀態。撤銷失敗（含請求 reject）要明確告知，不可假裝已取消。
 *  @returns true 表示 session 已撤銷；false 表示撤銷失敗（已提示使用者）。 */
export async function abortLoginAfterCancelledAccountSwitch(): Promise<boolean> {
  try {
    const res = await authAPI.logout()
    if (!res.result) {
      ElMessage.error(res.message || '無法取消登入，請稍後再試')
      return false
    }
  } catch (error: unknown) {
    // 請求失敗是 reject 而非 result:false；不可往外拋，否則呼叫端流程（如 Google callback）會卡住
    showComposableApiErrorToast(error, '無法取消登入，請稍後再試')
    return false
  }
  ElMessage.info('已取消登入，這台裝置上的資料保持不變')
  return true
}
