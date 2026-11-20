/** Shop 未指定開關時，僅在開發環境開放。 */
export function isShopEnabled(
  env: Pick<ImportMetaEnv, 'VITE_SHOP_ENABLED' | 'DEV'> = import.meta.env,
): boolean {
  if (env.VITE_SHOP_ENABLED === 'true') return true
  if (env.VITE_SHOP_ENABLED === 'false') return false
  return env.DEV
}
