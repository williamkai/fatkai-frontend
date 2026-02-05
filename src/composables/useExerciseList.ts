import { ref, reactive } from 'vue' // 1. 拿掉 onMounted
import { exerciseAPI, type ExerciseItem, type ExerciseQueryParams } from '@/api/exercise'
import { ElMessage, ElMessageBox } from 'element-plus'

export function useExerciseList() {
  // 1. 狀態定義
  const isLoading = ref(false)
  const exerciseList = ref<ExerciseItem[]>([])
  const totalItems = ref(0)

  // 搜尋參數
  const queryParams = reactive<ExerciseQueryParams>({
    page: 1,
    per_page: 12,
    keyword: '',
    scope: 'smart',
    sort_by: 'updated_at',
    order: 'desc',
  })

  // 2. 核心動作
  const fetchExercises = async () => {
    isLoading.value = true
    try {
      const res = await exerciseAPI.list(queryParams)
      if (res.result) {
        exerciseList.value = res.data.items
        totalItems.value = res.data.pagination.total
      }
    } catch (error) {
      console.error('Fetch exercises error:', error)
      ElMessage.error('載入失敗')
      exerciseList.value = []
      totalItems.value = 0
    } finally {
      isLoading.value = false
    }
  }

  // 搜尋
  const handleSearch = () => {
    queryParams.page = 1
    fetchExercises()
  }

  // 排序
  const handleSortChange = () => {
    handleSearch()
  }

  // 換頁
  const changePage = (p: number) => {
    queryParams.page = p
    fetchExercises()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  // 刪除
  const handleDelete = async (id: number) => {
    try {
      await ElMessageBox.confirm('刪除後無法復原，確定要繼續嗎？', '刪除確認', {
        confirmButtonText: '確認刪除',
        cancelButtonText: '再想想',
        type: 'warning',
        center: true,
      })

      await exerciseAPI.delete(id)
      ElMessage.success('刪除成功')
      fetchExercises()
    } catch (err) {
      if (err !== 'cancel') console.error(err)
    }
  }

  // 3. 初始化
  // ★★★ 刪除這裡！不要讓它自動執行 ★★★
  /*
  onMounted(() => {
    fetchExercises()
  })
  */

  return {
    isLoading,
    exerciseList,
    totalItems,
    queryParams,
    fetchExercises, // 必須手動呼叫這個才會抓資料
    handleSearch,
    handleSortChange,
    changePage,
    handleDelete,
  }
}
