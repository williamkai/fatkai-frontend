/** 從推薦抽屜前往黑名單頁：一律先詢問；有尚未記錄的選擇或標記時額外提醒不會保留 */
export interface UseBlocklistNavigationReturn {
  /** 使用者確認才換頁並回 true；取消回 false */
  goToBlocklist: () => Promise<boolean>
}

export function useBlocklistNavigation(
  hasPendingWork: () => boolean,
): UseBlocklistNavigationReturn {
  const router = useRouter()

  async function goToBlocklist(): Promise<boolean> {
    const message = hasPendingWork()
      ? '即將離開推薦並前往推薦黑名單，目前已選擇的食物與尚未送出的標記不會保留，確定要前往嗎？'
      : '即將離開推薦並前往推薦黑名單，確定要前往嗎？'
    try {
      await ElMessageBox.confirm(message, '前往推薦黑名單', {
        confirmButtonText: '前往',
        cancelButtonText: '留在這裡',
        type: 'warning',
        distinguishCancelAndClose: true,
      })
    } catch (error: unknown) {
      if (error === 'cancel' || error === 'close') return false
      throw error
    }
    await router.push({ name: 'FoodRecommendationBlocklist' })
    return true
  }

  return { goToBlocklist }
}
