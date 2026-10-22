/**
 * push 批次中途丟出錯誤時，仍需把「給使用者的附註」（例如動作庫同步已關閉而被擋下的訓練）帶出去。
 * 附註掛在錯誤物件上（WeakMap，不改動錯誤本身，呼叫端的 identity 比對不受影響）。
 */
const pushNotices = new WeakMap<object, string>()

/** 把附註掛到錯誤上；非物件的錯誤值包成 Error 以便掛載，回傳實際要 throw 的值 */
export function attachPushNotice(error: unknown, notice: string): object {
  const target = typeof error === 'object' && error !== null ? error : new Error(String(error))
  pushNotices.set(target, notice)
  return target
}

export function getPushNotice(error: unknown): string | undefined {
  return typeof error === 'object' && error !== null ? pushNotices.get(error) : undefined
}
