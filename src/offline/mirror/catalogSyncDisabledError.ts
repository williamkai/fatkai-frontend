import type { SystemModuleCode } from '@/core/types'

/**
 * 某筆紀錄（例如訓練）依賴的目錄項目（例如自訂動作）尚未同步，而該目錄模組的同步開關是關閉的。
 * 為了守住「模組同步關閉就不上傳」的承諾，不能為了解析依賴而偷偷呼叫建立 API
 * （建立動作會同時產生全站可見的公開根項目），改由呼叫端提示使用者後保留本機草稿（M-030）。
 */
export class CatalogSyncDisabledError extends Error {
  readonly moduleCode: SystemModuleCode
  readonly itemName: string

  constructor(moduleCode: SystemModuleCode, itemName: string) {
    super(`「${itemName}」尚未同步，且該模組的同步已關閉`)
    this.name = 'CatalogSyncDisabledError'
    this.moduleCode = moduleCode
    this.itemName = itemName
  }
}
