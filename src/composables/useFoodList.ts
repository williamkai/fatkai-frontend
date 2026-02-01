/**
 * 檔案：src/composables/useFoodList.ts
 * 職責：封裝「食物列表」相關的所有邏輯
 * 好處：
 * 1. 讓 View (FoodItemsView.vue) 保持乾淨
 * 2. 邏輯可以重複利用 (例如在 DietLogManager 也可以用同一個邏輯來搜尋食物)
 */

import { ref, reactive, onMounted } from 'vue'
import { foodItemAPI, type FoodItem, type FoodQueryParams } from '@/api/food-item'
import { ElMessage, ElMessageBox } from 'element-plus'

export function useFoodList() {
  // --- 1. 定義狀態 (State) ---
  // 這些變數會跟著 UI 連動 (Reactive)

  const isLoading = ref(false)
  const foodList = ref<FoodItem[]>([]) // 存放 API 回傳的食物陣列
  const totalItems = ref(0)            // 存放 API 回傳的總筆數

  // 搜尋參數：使用 reactive 因為它是物件，且我們希望裡面的屬性變動時觸發更新
  const queryParams = reactive<FoodQueryParams>({
    page: 1,
    per_page: 12,
    keyword: '',
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  // --- 2. 定義動作 (Actions) ---

  /**
   * 核心函式：向後端抓取資料
   */
  const fetchFoods = async () => {
    isLoading.value = true // 開啟轉圈圈
    try {
      // 呼叫 API 層
      // 注意：這裡直接 await，因為 request.ts 已經幫我們把 .data 拆好了
      const res = await foodItemAPI.list(queryParams)

      // 更新狀態
      if (res.result) {
        foodList.value = res.data.items
        totalItems.value = res.data.pagination.total
      }
    } catch (error) {
      console.error('Fetch foods error:', error)
      ElMessage.error('載入失敗，請稍後再試')
      // 發生錯誤時，清空列表，避免顯示舊資料
      foodList.value = []
      totalItems.value = 0
    } finally {
      isLoading.value = false // 無論成功失敗，都要關閉轉圈圈
    }
  }

  /**
   * 搜尋處理
   * 當關鍵字改變或範圍改變時呼叫
   */
  const handleSearch = () => {
    queryParams.page = 1 // 搜尋條件改變時，一定要回到第一頁
    fetchFoods()
  }

  /**
   * 排序改變
   */
  const handleSortChange = () => {
    handleSearch() // 排序改變也視為一種搜尋
  }

  /**
   * 刪除邏輯
   */
  const handleDelete = async (id: number) => {
    try {
      // 1. 先跳出確認視窗 (防呆)
      await ElMessageBox.confirm(
        '刪除後無法復原，確定要繼續嗎？',
        '刪除確認',
        {
          confirmButtonText: '刪除',
          cancelButtonText: '取消',
          type: 'warning',
          center: true,
          // 自定義 class 來調整 element-plus 樣式以符合我們的主題
          customClass: '!rounded-2xl !w-[90%] md:!w-[420px]',
        }
      )

      // 2. 使用者按了確定，呼叫 API
      await foodItemAPI.delete(id)

      // 3. 成功提示
      ElMessage.success('刪除成功')

      // 4. 重新抓取列表 (更新畫面)
      fetchFoods()
    } catch (err) {
      // 使用者按取消會跑進這裡，通常不需要做任何事
      // 除非是 API 錯誤
      if (err !== 'cancel') {
        console.error(err)
      }
    }
  }

  /**
   * 換頁邏輯
   */
  const changePage = (p: number) => {
    queryParams.page = p
    fetchFoods()
    // 貼心功能：換頁後自動滾動到最上面
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // --- 3. 生命週期 (Lifecycle) ---
  // 元件掛載完成後，自動抓一次資料
  onMounted(() => {
    fetchFoods()
  })

  // --- 4. 匯出 (Return) ---
  // 把 View 需要用到的東西丟出去
  return {
    isLoading,
    foodList,
    totalItems,
    queryParams,
    fetchFoods,
    handleSearch,
    handleSortChange,
    handleDelete,
    changePage,
  }
}
