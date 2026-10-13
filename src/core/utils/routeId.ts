/** 路由上的資源 id 必須能對應後端 int32 正整數，禁止 NaN 與截斷轉型。 */
export function parseResourceRouteId(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) return null
  const id = Number(value)
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null
}
