/** Shop 價格一律為新台幣整數元。 */
export function formatShopPrice(price: number): string {
  return `NT$ ${price.toLocaleString('zh-TW', { maximumFractionDigits: 0 })}`
}
