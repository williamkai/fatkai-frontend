/** 分析頁預設區間起日：當年 1 月 1 日（本地曆日 YYYY-MM-DD） */
export function getYearStart(): string {
  return `${new Date().getFullYear()}-01-01`
}
