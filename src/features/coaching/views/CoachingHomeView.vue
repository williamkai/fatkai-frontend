<script setup lang="ts">
import type { RelationshipRole } from '../types'
import { useCoachingAccess } from '../composables/useCoachingAccess'
import { useCoachingRelationships } from '../composables/useCoachingRelationships'

const { isCoach, applyStatus, isApplying, applyForCoach } = useCoachingAccess()

const { isLoading, list, total, queryParams, changePage, setRole, endRelationship } =
  useCoachingRelationships()

const roleTab = computed<RelationshipRole>({
  get: () => queryParams.as ?? 'trainee',
  set: (role) => setRole(role),
})

const router = useRouter()
const openStudent = (relationshipId: number): void => {
  void router.push({ name: 'CoachingStudent', params: { relationshipId } })
}

const openTemplates = (): void => {
  void router.push({ name: 'CoachingTemplates' })
}

const formatDate = (iso: string): string => iso.slice(0, 10)
</script>

<template>
  <div class="max-w-3xl mx-auto space-y-6 pb-24">
    <BasePageHeader
      title="教練指導"
      subtitle="COACHING"
      icon="/images/workout-log/WorkoutLog.png"
      theme="orange"
      layout="center"
    />

    <el-tabs v-model="roleTab" data-test="coaching-role-tabs">
      <el-tab-pane label="我的教練" name="trainee" />
      <el-tab-pane label="我的學員" name="coach" />
    </el-tabs>

    <p class="text-xs text-gray-500 dark:text-gray-400">
      <template v-if="roleTab === 'trainee'">
        收到教練的邀請連結後，開啟連結即可成為學員；教練安排的課表可在訓練頁「教練課表」匯入。
      </template>
      <template v-else>你以教練身分指導的學員。任何一方都可以隨時解除關係。</template>
    </p>

    <template v-if="roleTab === 'coach'">
      <template v-if="isCoach">
        <CoachInvitationPanel />
        <el-button round class="w-full" data-test="open-templates" @click="openTemplates">
          訓練模板庫
        </el-button>
      </template>
      <CoachApplyCard
        v-else
        :status="applyStatus"
        :is-applying="isApplying"
        @apply="applyForCoach"
      />
    </template>

    <div class="relative min-h-40">
      <BaseLoading :active="isLoading" text="讀取中..." theme="orange" />

      <div v-if="!isLoading && list.length === 0">
        <BaseEmptyState
          :title="roleTab === 'trainee' ? '還沒有教練' : '還沒有學員'"
          :description="
            roleTab === 'trainee'
              ? '向你的教練索取邀請連結後開啟即可綁定'
              : '學員接受你的邀請後會出現在這裡'
          "
        />
      </div>

      <div v-else class="space-y-3">
        <BaseCard v-for="item in list" :key="item.id" data-test="relationship-card">
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0">
              <p class="font-bold truncate dark:text-white">
                {{ item.counterpart.nickname || '（未設定暱稱）' }}
              </p>
              <p class="text-xs text-gray-500 dark:text-gray-400">
                {{ formatDate(item.created_at) }} 開始
              </p>
            </div>
            <div class="flex gap-2 shrink-0">
              <el-button
                v-if="roleTab === 'coach' && isCoach"
                size="small"
                round
                data-test="relationship-open"
                @click="openStudent(item.id)"
              >
                查看紀錄
              </el-button>
              <el-button
                size="small"
                round
                type="danger"
                plain
                data-test="relationship-end"
                @click="endRelationship(item)"
              >
                解除
              </el-button>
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
