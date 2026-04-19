/**
 * Element Plus MessageBox 預設選項：Alert／刪除確認等全站一致按鈕與版型。
 */
import type { ElMessageBoxOptions } from 'element-plus'

/** 全站一致的 Alert 外觀（連線失敗、權限提示等） */
export function defaultMessageBoxAlertOptions(): Partial<ElMessageBoxOptions> {
  return {
    confirmButtonText: '我知道了',
    center: true,
    roundButton: true,
  }
}

/** 刪除確認對話框預設（與 useBaseList 等一致） */
export function defaultMessageBoxConfirmDeleteOptions(): Partial<ElMessageBoxOptions> {
  return {
    type: 'warning',
    confirmButtonText: '刪除',
    cancelButtonText: '取消',
    center: true,
  }
}
