/** 導覽文章的內部標籤前綴；對齊後端 app/use_cases/note/constants.py 的 GUIDE_TAG_PREFIX */
const GUIDE_TAG_PREFIX = 'guide:'

/** 公開頁面顯示用標籤：隱藏導覽文章的內部標籤（guide:*），其餘維持原順序 */
export function getPublicDisplayTags(tags: readonly string[] | null | undefined): string[] {
  return (tags ?? []).filter((tag) => !tag.trim().startsWith(GUIDE_TAG_PREFIX))
}
