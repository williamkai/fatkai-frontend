/**
 * 依 `useFirst()` 目前的值，把讀寫都即時轉發到 `first` 或 `second` 其中一個 reactive 物件。
 *
 * 用於本地優先讀寫架構下「同一份 queryParams 有 local／online 兩個獨立 reactive 版本，依
 * `shouldUseLocalMirror` 切換」的場景：`shouldUseLocalMirror.value ? local : online` 這種寫法
 * 只在 composable 執行當下判斷一次，之後模式若在同一個元件實例存活期間翻轉（例如 refresh token
 * 換回不同的模組權限），呼叫端手上的參照仍綁死在切換前那個物件。這裡改用 `Proxy`：回傳值本身是
 * 一個穩定不變的參照，元件可以放心解構後長期持有，每次存取都會依當下模式轉發到正確的底層物件。
 */
export function useModeSwitchedReactive<T extends object>(
  useFirst: () => boolean,
  first: T,
  second: T,
): T {
  const resolveTarget = (): T => (useFirst() ? first : second)

  // 刻意不把這個 Proxy 自己的 receiver 轉傳給 Reflect.get/set：receiver 不同於 target 時，
  // Reflect.set 對一般可寫資料屬性會改在 receiver 上 defineProperty，等於寫到這裡的空殼
  // target（{}）而不是真正的底層物件，讀寫會悄悄失效。改用 2 個參數的形式讓 target 自己當 receiver。
  return new Proxy({} as T, {
    get: (_target, prop) => Reflect.get(resolveTarget(), prop),
    set: (_target, prop, value) => Reflect.set(resolveTarget(), prop, value),
    has: (_target, prop) => Reflect.has(resolveTarget(), prop),
    ownKeys: () => Reflect.ownKeys(resolveTarget()),
    getOwnPropertyDescriptor: (_target, prop) =>
      Reflect.getOwnPropertyDescriptor(resolveTarget(), prop),
  })
}
