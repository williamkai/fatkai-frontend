import type { FormItemRule } from 'element-plus'

/**
 * 建立「必須選擇一個 id」的表單驗證器。不能用 el-form 內建的 `type:'number', min:1`——
 * Local-Only 模式下帳戶／分類等本機 id 是 `localIdFromClientUuid()` 產生的合成負數
 * （見 core/offline/localId.ts），`min:1` 會把合法的負數 id 誤判成「未選擇」。
 * `0` 才是唯一真正代表「尚未選擇」的哨兵值（真實伺服器 id 從 1 起算，合成負數 id 永遠不是 0）。
 */
export function createRequiredIdValidator(message: string): NonNullable<FormItemRule['validator']> {
  return (_rule: unknown, value: number, callback: (e?: Error) => void) => {
    if (!value) callback(new Error(message))
    else callback()
  }
}
