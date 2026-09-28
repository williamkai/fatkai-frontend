/**
 * 首頁「數據洞察」卡片與點擊後的小型導覽步驟。
 * 每張卡片步驟數可不同；image 缺省時彈窗顯示「截圖準備中」佔位（例如花費分析尚未補截圖）。
 * guideRoute 為最後一步「看完整指南」的前端寫死指南頁；缺省時顯示「完整指南撰寫中」。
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
  guideRoute?: { name: string }
}

export const DATA_INSIGHTS: readonly DataInsight[] = [
  {
    key: 'calorie-trend',
    title: '熱量趨勢',
    question: '每天平均吃多少？',
    icon: '/images/analytics/metrics.png',
    steps: [
      {
        image: '/images/guide/GuideDiet/diet.webp',
        title: '依日期與餐別記錄',
        description: '選好日期與早午晚餐，把吃了什麼記下來，熱量會自動加總。',
      },
      {
        image: '/images/guide/GuideDiet/diet-shopping-car.webp',
        title: '從食物庫快速挑選',
        description: '像購物車一樣勾選食物、調整份量，一次加入整餐。',
      },
      {
        image: '/images/guide/GuideDiet/diet-1.webp',
        title: '營養比例一眼看懂',
        description: '圓餅圖顯示蛋白質、碳水、脂肪比例，對照目標看今天吃得如何。',
      },
    ],
    guideRoute: { name: 'guide-diet' },
  },
  {
    key: 'weight-trend',
    title: '體重變化',
    question: '最近到底有沒有瘦？',
    icon: '/images/body-metric/weight-scale.png',
    steps: [
      {
        image: '/images/guide/GuideBodyMetric/BodyMetric-1.webp',
        title: '每天量一次體重',
        description: '填入體重與體脂，系統自動計算 BMR 與 TDEE。',
      },
      {
        image: '/images/guide/GuideBodyMetric/BodyMetric.webp',
        title: '趨勢圖看長期變化',
        description: '不被單日波動影響，從圖表看出這段時間到底是上升還是下降。',
      },
    ],
    guideRoute: { name: 'guide-body-metric' },
  },
  {
    key: 'training-growth',
    title: '訓練成長',
    question: '重量是不是一直在進步？',
    icon: '/images/library/exercise/fullbody.png',
    steps: [
      {
        image: '/images/guide/GuideWorkout/workout-add-1.webp',
        title: '挑選訓練動作',
        description: '從動作庫選擇今天要練的項目，逐組記錄重量與次數。',
      },
      {
        image: '/images/guide/GuideWorkout/workout-add-2.webp',
        title: '內建碼表與組休計時',
        description: '訓練中直接計時，組間休息不用再另外開計時器。',
      },
      {
        image: '/images/guide/GuideWorkout/workout-add-3.webp',
        title: '匯入過去的訓練',
        description: '一鍵帶入上次的菜單，對照之前的重量看看有沒有進步。',
      },
      {
        image: '/images/guide/GuideWorkout/workout-1.webp',
        title: '月曆回顧訓練頻率',
        description: '在月曆上看哪幾天有練，點進去就能看當日完整紀錄。',
      },
    ],
    guideRoute: { name: 'guide-workout' },
  },
  {
    key: 'spending-analysis',
    title: '花費分析',
    question: '錢都花去哪裡了？',
    icon: '/images/finance/analytics.png',
    steps: [
      {
        title: '記下每一筆收支',
        description: '依帳戶與分類記錄每筆花費，隨手就能記帳。',
      },
      {
        title: '分類統計看花費去向',
        description: '依分類彙整金額，快速找出最花錢的地方。',
      },
    ],
  },
]
