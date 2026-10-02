import type { NoteGuideTopic } from '@/features/note/types'

/**
 * 首頁「數據洞察」卡片與點擊後的小型導覽步驟。
 * 每張卡片步驟數可不同；image 缺省時彈窗顯示「截圖準備中」佔位。
 * guideType 對應後端公開導覽文章的情境主題（跨模組情境，非單一模組）；有文章時最後一步轉跳該文章。
 * guideRoute 為前端寫死的指南頁，作為沒有文章或讀取失敗時的備援；兩者皆缺省時顯示「完整指南撰寫中」。
 */
export interface InsightTourStep {
  /** 公開目錄下的截圖路徑 */
  image?: string
  title: string
  description: string
}

export interface DataInsight {
  key: string
  title: string
  question: string
  icon: string
  steps: readonly InsightTourStep[]
  guideType?: NoteGuideTopic
  guideRoute?: { name: string }
}

const INSIGHT_IMAGE_DIR = '/images/guide/insights'

export const DATA_INSIGHTS: readonly DataInsight[] = [
  {
    key: 'overview',
    title: '總覽',
    question: '這個網站能做什麼？',
    icon: '/images/guide/guide.png',
    steps: [
      {
        image: `${INSIGHT_IMAGE_DIR}/overview/01-home-guest.png`,
        title: '註冊登入，從首頁開始',
        description: '首頁說明這個網站能做什麼，點「申請帳號」或用 Google 登入就能開始。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/overview/02-onboarding-welcome.png`,
        title: '第一次登入先做簡單設定',
        description: '依引導填完基本資料與第一筆體態紀錄，大約幾分鐘就完成。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/overview/03-onboarding-goal.png`,
        title: '設定飲食目標',
        description: '選擇飲食目標並填入目標體重，之後的熱量建議會依此計算。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/overview/04-onboarding-body-metric.png`,
        title: '建立第一筆體態紀錄',
        description: '填入體重、身高與活動量，系統自動計算 BMR 與 TDEE。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/overview/05-module-plaza.png`,
        title: '依需求申請開通模組',
        description: '到「帳戶設定」的模組廣場，挑選需要的功能申請開通，不用的不必開。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/overview/06-home-logged-in.png`,
        title: '開通後從導覽列進入功能',
        description: '上方選單會列出你已開通的功能，點進去就能開始使用。',
      },
    ],
    guideType: 'OVERVIEW',
    guideRoute: { name: 'Guide' },
  },
  {
    key: 'weight-energy-analysis',
    title: '體重熱量分析',
    question: '吃的跟體重變化對得上嗎？',
    icon: '/images/body-metric/weight-scale.png',
    steps: [
      {
        image: `${INSIGHT_IMAGE_DIR}/weight-energy-analysis/03-body-metric-home.png`,
        title: '體態紀錄，右下角+開始紀錄',
        description: '主畫面顯示 TDEE、目標熱量與熱量缺口，知道一天大概該吃多少。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/weight-energy-analysis/02-body-metric-form.png`,
        title: '輸入體重、身高與活動量',
        description: '新增體態紀錄後，系統依你的資料估算 BMR 與 TDEE。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/weight-energy-analysis/01-diet-log.png`,
        title: '飲食紀錄-記下每天吃的',
        description: '依日期與餐別記錄，熱量與三大營養素自動加總，並對照目標熱量。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/weight-energy-analysis/04-body-metric-trend.png`,
        title: '趨勢圖看長期變化',
        description: '可切換本週、本月或自訂區間，不被單日波動影響判斷。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/weight-energy-analysis/05-analytics-weight.png`,
        title: '分析儀表板比對吃與體重',
        description: '體重趨勢搭配目標體重、預估達成時間與建議每日熱量，檢視兩者是否對得上。',
      },
    ],
    guideType: 'WEIGHT_ENERGY_ANALYSIS',
    guideRoute: { name: 'guide-diet' },
  },
  {
    key: 'workout-progress',
    title: '訓練成長',
    question: '重量是不是一直在進步？',
    icon: '/images/library/exercise/fullbody.png',
    steps: [
      {
        image: `${INSIGHT_IMAGE_DIR}/workout-progress/02-workout-calendar.png`,
        title: '月曆回顧訓練頻率',
        description: '哪幾天有練一目了然，點日期就能看當天的完整訓練內容。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/workout-progress/01-live-workout.png`,
        title: '訓練中即時記錄',
        description: '逐組填入重量、次數與 RPE，內建組間休息計時，不用另外開計時器。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/workout-progress/03-analytics-growth.png`,
        title: '可以進入分析總覽，看動作的進步趨勢',
        description: '選擇訓練部位與動作，用趨勢圖查看最大重量與總容量的變化。',
      },
    ],
    guideType: 'WORKOUT_PROGRESS',
    guideRoute: { name: 'guide-workout' },
  },
  {
    key: 'spending-analysis',
    title: '花費分析',
    question: '錢都花去哪裡了？',
    icon: '/images/finance/analytics.png',
    steps: [
      {
        image: `${INSIGHT_IMAGE_DIR}/spending-analysis/01-dashboard.png`,
        title: '儀表板總覽財務狀況',
        description: '淨資產、本月收支、帳戶與近期交易集中在同一頁。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/spending-analysis/02-accounts.png`,
        title: '管理資產與負債帳戶',
        description: '銀行、現金、電子錢包、信用卡分開記錄，資產與負債一目了然。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/spending-analysis/03-transactions.png`,
        title: '記錄每一筆收支與轉帳',
        description: '支出、收入、轉帳都能記，也能依帳戶、類型與日期篩選。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/spending-analysis/04-categories.png`,
        title: '自訂收支分類',
        description: '系統內建常用分類，也能新增自己的子分類，讓統計符合你的習慣。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/spending-analysis/05-budget.png`,
        title: '設定預算控制花費',
        description: '依分類設定每月預算，隨時看已用比例與剩餘金額。',
      },
      {
        image: `${INSIGHT_IMAGE_DIR}/spending-analysis/06-monthly-report.png`,
        title: '月報表看錢花去哪',
        description: '依分類彙整支出與收入占比，快速找出最花錢的地方。',
      },
    ],
    guideType: 'SPENDING_ANALYSIS',
  },
]
