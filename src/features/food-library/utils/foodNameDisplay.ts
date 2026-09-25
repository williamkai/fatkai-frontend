export interface FoodNameParts {
  main: string
  suffix: string
}

const TRAILING_PAREN_SUFFIX_RE = /(\([^)]+\)|（[^）]+）)$/

/** 後綴（含括號）超過這個長度就不拆：固定顯示的後綴不會縮，太長會撐破版面、把主名稱擠到看不見 */
export const MAX_PINNED_SUFFIX_LENGTH = 10

/** 若名稱結尾為半形 () 或全形 （） 的短後綴（如「（去皮）」「(100g)」），拆出 suffix 供 UI 強制顯示；
 *  後綴太長時不拆，交給 UI 以整段換行顯示 */
export function splitFoodNameDisplay(name: string): FoodNameParts {
  const match = name.match(TRAILING_PAREN_SUFFIX_RE)
  if (!match || match.index === undefined || match[0].length > MAX_PINNED_SUFFIX_LENGTH) {
    return { main: name, suffix: '' }
  }
  return {
    main: name.slice(0, match.index),
    suffix: match[0],
  }
}
