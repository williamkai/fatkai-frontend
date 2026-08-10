/**
 * 全站共用的「伺服器目前連不連得上」訊號：跟 useOnlineStatus（單純瀏覽器 online/offline 事件，
 * 每個元件各自一份）不同，這裡反映「打 API 有沒有真的通」，且是唯一一份跨元件共用的狀態——
 * 任何模組偵測到 core/http/errors.ts::isServerUnreachable() 的錯誤都呼叫 markServerUnavailable()，
 * 讓其餘模組（useModuleSyncMode.ts 的讀取分流、各 Cloud-Synced 模組的寫入路徑）一起降級成本機模式，
 * 不用等各自也踩到一次失敗才反應過來。恢復由 syncOrchestrator.ts::checkAndSyncAllModules() 成功時
 * 呼叫 markServerAvailable()，重試排程見 useAppBootstrapSync.ts。
 * 純狀態容器，刻意不 import 任何其他業務模組，避免循環引用。不持久化：重新整理後一律先假設可連上，
 * 交由下一次真正的 API 呼叫證明。
 */

export const useServerAvailabilityStore = defineStore('serverAvailability', () => {
  const isServerAvailable = ref(true)

  const markServerAvailable = (): void => {
    isServerAvailable.value = true
  }

  const markServerUnavailable = (): void => {
    isServerAvailable.value = false
  }

  return {
    isServerAvailable,
    markServerAvailable,
    markServerUnavailable,
  }
})
