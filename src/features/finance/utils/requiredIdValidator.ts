import type { FormItemRule } from 'element-plus'

/**
 * 建立「必須選擇一個 id」的表單驗證器。不能用 el-form 內建的 `type:'number', min:1`——
 * Local-Only 模式下帳戶／分類等本機 id 是 `localIdFromClientUuid()` 產生的合成負數
 * （見 offline/storage/localId.ts），`min:1` 會把合法的負數 id 誤判成「未選擇」。
 * `0` 才是唯一真正代表「尚未選擇」的哨兵值（真實伺服器 id 從 1 起算，合成負數 id 永遠不是 0）。
 */
export function createRequiredIdValidator(message: string): NonNullable<FormItemRule['validator']> {
  return (_rule: unknown, value: number, callback: (e?: Error) => void) => {
    if (!value) callback(new Error(message))
    else callback()
  }
}

/**
 * 搭配上面 `0` 哨兵值使用：el-select 預設只把 `''`／`undefined`／`null` 視為「未選擇」
 * （見 Element Plus `DEFAULT_EMPTY_VALUES`），不包含 `0`，所以在還沒選擇時會直接把
 * `0` 當成「已選中但找不到對應選項」，顯示成字面上的 0 而不是 placeholder。
 * 綁這個帳戶／id 類必選 el-select 的 `:empty-values`，讓 `0` 也被視為空值。
 */
export const REQUIRED_ID_EMPTY_VALUES = [undefined, null, '', 0]
