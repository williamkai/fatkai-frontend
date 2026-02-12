<script setup lang="ts">
import { ref, watch, reactive } from 'vue'
import { Close, Search, CopyDocument } from '@element-plus/icons-vue'
import { workoutLogAPI, type WorkoutLogItem, type WorkoutLogQueryParams } from '@/api/workout-log'
import WorkoutLogCard from '@/components/Workout/WorkoutLogCard.vue'
import { ElMessage } from 'element-plus'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', log: WorkoutLogItem): void
}>()

// --- 資料狀態 ---
const isLoading = ref(false)
const historyLogs = ref<WorkoutLogItem[]>([])
const queryParams = reactive<WorkoutLogQueryParams>({
  page: 1,
  per_page: 10,
  keyword: '',
})
const totalItems = ref(0)

// --- 抓取資料 ---
const fetchHistory = async () => {
  isLoading.value = true
  try {
    const res = await workoutLogAPI.list(queryParams)
    if (res.result) {
      historyLogs.value = res.data.items
      totalItems.value = res.data.pagination.total
    }
  } catch (e) {
    console.error(e)
  } finally {
    isLoading.value = false
  }
}

// --- 監聽開啟 ---
watch(
  () => props.visible,
  (val) => {
    if (val) {
      // 每次打開重置搜尋並抓取
      queryParams.keyword = ''
      queryParams.page = 1
      fetchHistory()
    }
  },
)

// --- 搜尋防抖 ---
let searchTimeout: ReturnType<typeof setTimeout>
watch(
  () => queryParams.keyword,
  () => {
    clearTimeout(searchTimeout)
    searchTimeout = setTimeout(() => {
      queryParams.page = 1
      fetchHistory()
    }, 500)
  },
)

const changePage = (p: number) => {
  queryParams.page = p
  fetchHistory()
}

const handleSelect = (log: WorkoutLogItem) => {
  emit('select', log)
  ElMessage.success(`已匯入課表：${log.title}`)
  emit('update:visible', false) // 選完自動關閉
}

const close = () => emit('update:visible', false)
</script>

<template>
  <el-drawer
    :model-value="visible"
    @update:model-value="close"
    title="匯入歷史紀錄"
    direction="btt"
    size="85%"
    :with-header="false"
    append-to-body
    class="!w-full md:!w-[500px] !left-auto !right-0 !rounded-tl-3xl !rounded-l-2xl no-header-drawer !bg-gray-50 dark:!bg-zinc-950"
  >
    <div class="flex flex-col h-full bg-gray-50 dark:bg-zinc-950">
      <div
        class="flex-none bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 z-20"
      >
        <div class="flex items-center justify-between px-4 h-14">
          <button
            @click="close"
            class="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <el-icon class="text-xl text-gray-500"><Close /></el-icon>
          </button>

          <h2 class="font-bold text-lg dark:text-white flex items-center gap-2">
            <el-icon><CopyDocument /></el-icon> 選擇歷史課表
          </h2>

          <div class="w-8"></div>
        </div>

        <div class="px-4 pb-3">
          <div class="relative group">
            <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <el-icon class="text-gray-400 group-focus-within:text-indigo-500 transition-colors"
                ><Search
              /></el-icon>
            </div>
            <input
              v-model="queryParams.keyword"
              type="text"
              class="block w-full pl-10 pr-3 py-2.5 border-none rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all text-sm font-medium"
              placeholder="搜尋標題 (如: 胸、背)..."
            />
          </div>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
        <div v-if="isLoading" class="flex flex-col items-center justify-center py-12 space-y-4">
          <div
            class="animate-spin w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full"
          ></div>
          <p class="text-xs text-gray-400 animate-pulse">讀取歷史紀錄中...</p>
        </div>

        <div v-else-if="historyLogs.length > 0" class="space-y-3">
          <WorkoutLogCard
            v-for="log in historyLogs"
            :key="log.id"
            :log="log"
            @click="handleSelect(log)"
            class="hover:border-indigo-500 cursor-pointer active:scale-[0.98] transition-transform"
          />
        </div>

        <div v-else class="text-center py-12 text-gray-400">
          <p class="text-4xl mb-4 grayscale opacity-50">📭</p>
          <p class="font-bold">找不到紀錄</p>
          <p class="text-xs mt-1">試試看不同的關鍵字？</p>
        </div>

        <div
          v-if="historyLogs.length > 0 && totalItems > queryParams.per_page!"
          class="flex justify-center pt-6 pb-4"
        >
          <el-pagination
            layout="prev, pager, next"
            small
            background
            :total="totalItems"
            :page-size="queryParams.per_page"
            :current-page="queryParams.page"
            @current-change="changePage"
          />
        </div>
      </div>
    </div>
  </el-drawer>
</template>
