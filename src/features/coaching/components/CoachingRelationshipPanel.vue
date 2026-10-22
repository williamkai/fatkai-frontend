<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { SystemModuleCode } from '@/core/types'
import type { RelationshipRole } from '../types'
import { useCoachingRelationships } from '../composables/useCoachingRelationships'

const props = defineProps<{ role: RelationshipRole }>()
const { isLoading, loadError, list, total, queryParams, fetchData, changePage, endRelationship } =
  useCoachingRelationships(props.role)
const authStore = useAuthStore()
const canGuide = computed<boolean>(() => authStore.hasModule(SystemModuleCode.FITNESS_COACHING))
const router = useRouter()
const openStudent = (relationshipId: number): void => {
  void router.push({ name: 'CoachingStudent', params: { relationshipId } })
}
/** 後端回 UTC 瞬時；以臺北曆日顯示，避免 00:00–08:00 建立的紀錄顯示成前一天 */
const formatDate = (iso: string): string => toTpeCalendarDateYmd(iso)
</script>

<template>
  <div class="space-y-4" :data-test="`relationships-${role}`">
    <div class="flex items-start justify-between gap-3">
      <p class="min-w-0 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
        {{
          role === 'trainee'
            ? '收到教練的邀請連結後，開啟連結即可成為學員；教練安排的課表可在訓練頁「教練課表」匯入。'
            : '查看學員訓練紀錄、安排課表；任何一方都可以隨時解除關係。'
        }}
      </p>
      <el-button
        circle
        size="small"
        class="shrink-0"
        :disabled="isLoading"
        :aria-label="role === 'trainee' ? '重新整理教練名單' : '重新整理學員名單'"
        title="重新整理"
        @click="fetchData"
      >
        <el-icon :class="{ 'animate-spin': isLoading }"><i-ep-refresh /></el-icon>
      </el-button>
    </div>
    <div class="relative min-h-40">
      <BaseLoading :active="isLoading" text="讀取中..." theme="orange" />
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && list.length === 0"
        :title="role === 'trainee' ? '還沒有教練' : '還沒有學員'"
        :description="
          role === 'trainee'
            ? '向你的教練索取邀請連結後開啟即可綁定'
            : '學員接受你的邀請後會出現在這裡'
        "
      />
      <div v-else-if="!isLoading" class="space-y-3">
        <BaseCard v-for="item in list" :key="item.id" data-test="relationship-card">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0 flex-1">
              <p class="truncate font-bold dark:text-white">
                {{ item.counterpart.nickname || '（未設定暱稱）' }}
              </p>
              <p class="text-xs text-gray-500 dark:text-gray-400">
                {{ formatDate(item.created_at) }} 開始
              </p>
            </div>
            <div class="flex shrink-0 gap-2">
              <el-button
                v-if="role === 'coach' && canGuide"
                size="small"
                round
                data-test="relationship-open"
                @click="openStudent(item.id)"
                >管理訓練</el-button
              >
              <el-button
                size="small"
                round
                type="danger"
                plain
                data-test="relationship-end"
                @click="endRelationship(item)"
                >解除</el-button
              >
            </div>
          </div>
        </BaseCard>
      </div>
      <div v-if="total > (queryParams.per_page ?? 20)" class="flex justify-center pt-6">
        <el-pagination
          layout="prev, pager, next"
          small
          background
          :total="total"
          :page-size="queryParams.per_page"
          :current-page="queryParams.page"
          @current-change="changePage"
        />
      </div>
    </div>
  </div>
</template>
