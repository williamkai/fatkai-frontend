export interface FoodNameParts {
  main: string
  suffix: string
}

const TRAILING_PAREN_SUFFIX_RE = /(\([^)]+\)|（[^）]+）)$/

/** 若名稱結尾為半形 () 或全形 （），拆出 suffix 供 UI 強制顯示 */
export function splitFoodNameDisplay(name: string): FoodNameParts {
  const match = name.match(TRAILING_PAREN_SUFFIX_RE)
  if (!match || match.index === undefined) {
    return { main: name, suffix: '' }
  }
  return {
    main: name.slice(0, match.index),
    suffix: match[0],
  }
}
