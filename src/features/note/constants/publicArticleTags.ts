export interface PublicArticleTag {
  /** 精確比對用字串，需與公開筆記（Note visibility=public）貼的 tags 內容完全一致 */
  tag: string
  label: string
  description: string
}

/**
 * 公開文章（公開筆記）標籤快篩清單：純前端維護的編輯選單，不對應後端任何列舉或主檔 API
 * （公開筆記的 tags 是自由字串陣列，見 app/features/note/constants.py 與
 * NotePublicQueryParams.tag 精確比對）。首頁 HomePublicArticles 與 PublicNoteListView 的
 * 標籤快篩按鈕共用同一份清單。
 * 新增分類時，在這裡加一筆，並在對應的公開文章上貼上完全相同字串的標籤即可，
 * 不需要改後端或前端資料層。
 */
export const PUBLIC_ARTICLE_TAGS: readonly PublicArticleTag[] = [
  { tag: '導覽', label: '導覽', description: '認識網站功能與使用方式' },
  { tag: '心得', label: '心得', description: '記錄與分享的心路歷程' },
  { tag: '學習筆記', label: '學習筆記', description: '知識整理與重點摘要' },
  { tag: '攻略', label: '攻略', description: '實用的方法與具體做法' },
] as const
