/**
 * 將 Vue Router 的動態路由參數解析為 Note 正整數 ID。
 *
 * 只接受十進位正整數，不接受小數、負號、科學記號或混合字元。
 */
export function parseNoteRouteId(routeParam: unknown): number | null {
  const rawValue = Array.isArray(routeParam) ? routeParam[0] : routeParam

  if (typeof rawValue !== 'string') return null
  if (!/^[1-9]\d*$/.test(rawValue)) return null

  const id = Number(rawValue)
  return Number.isSafeInteger(id) ? id : null
}
