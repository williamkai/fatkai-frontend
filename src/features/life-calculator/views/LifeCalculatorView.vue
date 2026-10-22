<script setup lang="ts">
import { formatDateLocal } from '@/core/utils/date'
import { useLifeCalculatorGranularity } from '../composables/useLifeCalculatorGranularity'
import { useLifeCalculatorPeople } from '../composables/useLifeCalculatorPeople'
import { useLifeGoals } from '../composables/useLifeGoals'
import { usePersonLifeStats, type PersonLifeInput } from '../composables/usePersonLifeStats'
import {
  getDefaultExpectedAge,
  GRANULARITY_OPTIONS,
  LIFE_CALCULATOR_GRID_CONFIG,
  LIFE_GOAL_STATUS_OPTIONS,
} from '../constants'
import type {
  CreateLifeCalculatorPersonData,
  CreateLifeGoalData,
  LifeCalculatorPerson,
  LifeGoal,
  UpdateLifeCalculatorPersonData,
  UpdateLifeGoalData,
} from '../types'
import { computeGoalQuantityProgress, daysUntil, formatDaysUntilLabel } from '../utils/goalProgress'
import { buildGoalUnitMarkers } from '../utils/goalTimelineMarkers'

const {
  people,
  isLoading: isPeopleLoading,
  isSaving: isPersonSaving,
  createPerson,
  updatePerson,
  deletePerson,
} = useLifeCalculatorPeople()

const selectedPersonId = ref<number | null>(null)

watch(
  people,
  (list) => {
    if (selectedPersonId.value !== null && list.some((p) => p.id === selectedPersonId.value)) return
    selectedPersonId.value = list[0]?.id ?? null
  },
  { immediate: true },
)

const selectedPerson = computed<LifeCalculatorPerson | null>(
  () => people.value.find((p) => p.id === selectedPersonId.value) ?? null,
)

const { granularity, setGranularity } = useLifeCalculatorGranularity()

const personLifeInput = computed<PersonLifeInput | null>(() => {
  const person = selectedPerson.value
  if (!person) return null
  return {
    birthday: person.birthday,
    expectedAge: person.expected_age ?? getDefaultExpectedAge(person.gender),
  }
})

const { stats, unitCells } = usePersonLifeStats(personLifeInput, granularity)

// ── 人生目標清單（先於格子區塊宣告，因為要標記到格子上） ─────────
const {
  goals,
  markerGoals,
  fetchGoals,
  fetchMarkerGoals,
  total: goalsTotal,
  isLoading: isGoalsLoading,
  loadError: goalsLoadError,
  isSaving: isGoalSaving,
  queryParams,
  handleSearch,
  changePage: changeGoalsPage,
  createGoal,
  updateGoal,
  updateGoalQuantity,
  handleDelete: deleteGoal,
} = useLifeGoals()

const goalUnitMarkers = computed<Map<number, LifeGoal[]>>(() => {
  const person = selectedPerson.value
  if (!person) return new Map()
  return buildGoalUnitMarkers(
    markerGoals.value,
    person.id,
    person.birthday,
    granularity.value,
    stats.value?.totalUnits ?? 0,
  )
})

// 時間軸標記與下方清單的篩選脫鉤：依選中對象另外取回全部目標
watch(
  () => selectedPerson.value?.id ?? null,
  (personId) => {
    void fetchMarkerGoals(personId)
  },
  { immediate: true },
)

interface DisplayCell {
  isPast: boolean
  goals: LifeGoal[] | null
}

const displayCells = computed<DisplayCell[]>(() =>
  unitCells.value.map((cell, index) => ({
    isPast: cell.isPast,
    goals: goalUnitMarkers.value.get(index) ?? null,
  })),
)

function cellClass(cell: DisplayCell): string {
  if (cell.goals) {
    return cell.isPast
      ? 'cursor-pointer bg-red-400 dark:bg-red-500'
      : 'cursor-pointer bg-amber-400 dark:bg-amber-500'
  }
  return cell.isPast ? 'bg-purple-500 dark:bg-purple-400' : 'bg-gray-200 dark:bg-zinc-700'
}

function cellTitle(cell: DisplayCell): string | undefined {
  return cell.goals?.map((g) => g.title).join('、')
}

function handleCellClick(cell: DisplayCell): void {
  if (!cell.goals || cell.goals.length === 0) return
  const summary = cell.goals.map((g) => g.title).join('、')
  ElMessageBox.alert(summary, `${cell.goals.length} 個目標到期`, { confirmButtonText: '關閉' })
}

const gridStyle = computed<Record<string, string>>(() => {
  const { rows, cellSize, gap } = LIFE_CALCULATOR_GRID_CONFIG[granularity.value]
  return {
    gridTemplateRows: `repeat(${rows}, ${cellSize}px)`,
    gridAutoColumns: `${cellSize}px`,
    gridAutoFlow: 'column',
    gap: `${gap}px`,
  }
})

const scrollContainerRef = ref<HTMLDivElement | null>(null)

function scrollToToday(smooth: boolean): void {
  const container = scrollContainerRef.value
  const current = stats.value
  if (!container || !current) return
  const { rows, cellSize, gap } = LIFE_CALCULATOR_GRID_CONFIG[granularity.value]
  const columnIndex = Math.floor(current.unitsLived / rows)
  const columnOffset = columnIndex * (cellSize + gap)
  const target = Math.max(columnOffset - container.clientWidth / 2, 0)
  container.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' })
}

watch(
  [personLifeInput, granularity],
  () => {
    nextTick(() => scrollToToday(false))
  },
  { immediate: true },
)

const unitLabel = computed<string>(
  () => GRANULARITY_OPTIONS.find((option) => option.value === granularity.value)?.label ?? '',
)

// ── 追蹤對象新增/編輯 ─────────────────────────────────────────
const personDialogVisible = ref(false)
const editingPerson = ref<LifeCalculatorPerson | null>(null)

function openCreatePerson(): void {
  editingPerson.value = null
  personDialogVisible.value = true
}

function openEditPerson(person: LifeCalculatorPerson): void {
  editingPerson.value = person
  personDialogVisible.value = true
}

async function handlePersonSubmit(
  data: CreateLifeCalculatorPersonData | UpdateLifeCalculatorPersonData,
  id?: number,
): Promise<void> {
  const result = id
    ? await updatePerson(id, data as UpdateLifeCalculatorPersonData)
    : await createPerson(data as CreateLifeCalculatorPersonData)
  if (result) {
    personDialogVisible.value = false
    selectedPersonId.value = result.id
  }
}

async function handleDeletePerson(person: LifeCalculatorPerson): Promise<void> {
  if (await deletePerson(person)) await fetchGoals()
}

// ── 人生目標表單 ─────────────────────────────────────────────
const goalDialogVisible = ref(false)
const editingGoal = ref<LifeGoal | null>(null)

function openCreateGoal(): void {
  editingGoal.value = null
  goalDialogVisible.value = true
}

function openEditGoal(goal: LifeGoal): void {
  editingGoal.value = goal
  goalDialogVisible.value = true
}

async function handleGoalSubmit(
  data: CreateLifeGoalData | UpdateLifeGoalData,
  id?: number,
): Promise<void> {
  const success = id
    ? await updateGoal(id, data as UpdateLifeGoalData)
    : await createGoal(data as CreateLifeGoalData)
  if (success) goalDialogVisible.value = false
}

function personLabel(personId: number | null): string {
  if (personId === null) return '未指定對象'
  return people.value.find((p) => p.id === personId)?.relation_label ?? '未知對象'
}

function goalCountdownLabel(goal: LifeGoal): string | null {
  if (!goal.target_date) return null
  return formatDaysUntilLabel(daysUntil(goal.target_date))
}

function goalIsOverdue(goal: LifeGoal): boolean {
  return !!goal.target_date && daysUntil(goal.target_date) < 0
}

function bumpGoalQuantity(goal: LifeGoal, delta: number): void {
  if (goal.current_quantity === null) return
  void updateGoalQuantity(goal, goal.current_quantity + delta)
}

const goalsWithProgress = computed(() =>
  goals.value.map((goal) => ({ goal, progress: computeGoalQuantityProgress(goal) })),
)

function goalStatusOption(
  status: LifeGoal['status'],
): (typeof LIFE_GOAL_STATUS_OPTIONS)[number] | undefined {
  return LIFE_GOAL_STATUS_OPTIONS.find((opt) => opt.value === status)
}
</script>

<template>
  <div class="space-y-6 pb-6">
    <BasePageHeader
      title="人生計算器"
      subtitle="把「人生很短」換算成看得到的天數，順便設個目標給自己一點急迫感"
      icon="/images/life-calculator/hourglass.png"
      theme="purple"
      layout="center"
    />

    <div
      class="mx-auto max-w-2xl rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-600 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-gray-300"
    >
      資料已存進你的帳號，換裝置登入也看得到。可以追蹤自己跟家人，各自設定生日與目標；
      「預計活到幾歲」不填的話，會用內政部簡易生命表的性別平均餘命當預設值（可手動覆寫）。
    </div>

    <div v-if="isPeopleLoading" class="text-center text-sm text-gray-400 dark:text-gray-500">
      載入中…
    </div>

    <div v-else-if="people.length === 0" class="mx-auto max-w-2xl text-center">
      <p class="mb-3 text-sm text-gray-400 dark:text-gray-500">
        還沒有追蹤對象，先新增自己開始吧。
      </p>
      <el-button type="primary" @click="openCreatePerson">新增追蹤對象</el-button>
    </div>

    <template v-else>
      <div class="mx-auto flex max-w-2xl flex-wrap items-center justify-between gap-2">
        <el-radio-group
          :model-value="selectedPersonId ?? undefined"
          @update:model-value="(v) => (selectedPersonId = (v as number | undefined) ?? null)"
        >
          <el-radio-button v-for="p in people" :key="p.id" :value="p.id">{{
            p.relation_label
          }}</el-radio-button>
        </el-radio-group>
        <el-button circle size="small" aria-label="新增追蹤對象" @click="openCreatePerson">
          <el-icon><i-ep-plus /></el-icon>
        </el-button>
      </div>

      <div v-if="selectedPerson" class="mx-auto flex max-w-2xl justify-end gap-2 text-xs">
        <el-button text size="small" @click="openEditPerson(selectedPerson)">編輯此對象</el-button>
        <el-button text size="small" type="danger" @click="handleDeletePerson(selectedPerson)"
          >刪除</el-button
        >
      </div>

      <div v-if="stats" class="mx-auto max-w-2xl">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div
            class="rounded-xl border border-gray-200 bg-white p-4 text-center dark:border-zinc-700 dark:bg-zinc-800/50"
          >
            <p class="text-xs text-gray-500 dark:text-gray-400">已經歷</p>
            <p class="mt-1 text-xl font-bold text-purple-600 dark:text-purple-400">
              {{ stats.daysLived }} 天
            </p>
          </div>
          <div
            class="rounded-xl border border-gray-200 bg-white p-4 text-center dark:border-zinc-700 dark:bg-zinc-800/50"
          >
            <p class="text-xs text-gray-500 dark:text-gray-400">預計剩餘</p>
            <p class="mt-1 text-xl font-bold text-purple-600 dark:text-purple-400">
              {{ stats.daysRemaining }} 天
            </p>
          </div>
          <div
            class="rounded-xl border border-gray-200 bg-white p-4 text-center dark:border-zinc-700 dark:bg-zinc-800/50"
          >
            <p class="text-xs text-gray-500 dark:text-gray-400">已用比例</p>
            <p class="mt-1 text-xl font-bold text-purple-600 dark:text-purple-400">
              {{ stats.percentUsed }}%
            </p>
          </div>
          <div
            class="rounded-xl border border-gray-200 bg-white p-4 text-center dark:border-zinc-700 dark:bg-zinc-800/50"
          >
            <p class="text-xs text-gray-500 dark:text-gray-400">預計終點</p>
            <p class="mt-1 text-xl font-bold text-purple-600 dark:text-purple-400">
              {{ formatDateLocal(stats.expectedEndDate) }}
            </p>
          </div>
        </div>

        <div
          class="mt-6 rounded-xl border border-gray-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800/50"
        >
          <div class="mb-3 flex items-center justify-between gap-2">
            <p class="text-xs text-gray-500 dark:text-gray-400">
              每格代表一{{ unitLabel }}，共 {{ stats.totalUnits }} 格——左右滑動整條看
            </p>
            <el-button text size="small" @click="scrollToToday(true)">回到現在</el-button>
          </div>

          <div ref="scrollContainerRef" class="overflow-x-auto">
            <div class="grid" :style="gridStyle">
              <!-- 有目標的格子用真正的 <button>，鍵盤（Tab／Enter／Space）與螢幕閱讀器才能操作；
                   純顯示的格子維持 div，避免上千個 tab stop -->
              <component
                :is="cell.goals ? 'button' : 'div'"
                v-for="(cell, cellIndex) in displayCells"
                :key="cellIndex"
                :type="cell.goals ? 'button' : undefined"
                class="rounded-[1px]"
                :class="cellClass(cell)"
                :title="cellTitle(cell)"
                :aria-label="cell.goals ? `到期目標：${cellTitle(cell)}` : undefined"
                @click="handleCellClick(cell)"
              />
            </div>
          </div>

          <p
            v-if="goalUnitMarkers.size > 0"
            class="mt-2 text-center text-xs text-gray-400 dark:text-gray-500"
          >
            🟠 有目標到期・🔴 已過期的目標到期日・點格子看是哪個目標
          </p>

          <el-radio-group
            :model-value="granularity"
            name="granularity"
            aria-label="格子單位"
            class="mt-3 flex justify-center gap-2"
            @update:model-value="(value) => setGranularity(value as typeof granularity)"
          >
            <el-radio
              v-for="opt in GRANULARITY_OPTIONS"
              :key="opt.value"
              :value="opt.value"
              border
              size="small"
            >
              {{ opt.label }}
            </el-radio>
          </el-radio-group>
        </div>
      </div>
    </template>

    <!-- 人生目標清單 -->
    <div class="mx-auto max-w-2xl">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="text-base font-bold text-gray-700 dark:text-gray-200">人生目標</h2>
        <el-button type="primary" size="small" @click="openCreateGoal">+ 新增目標</el-button>
      </div>

      <div class="mb-3 flex flex-wrap gap-2">
        <el-select
          v-model="queryParams.person_id"
          placeholder="依對象篩選"
          clearable
          class="w-40"
          @change="handleSearch"
        >
          <el-option v-for="p in people" :key="p.id" :label="p.relation_label" :value="p.id" />
        </el-select>
        <el-select
          v-model="queryParams.status"
          placeholder="依狀態篩選"
          clearable
          class="w-32"
          @change="handleSearch"
        >
          <el-option
            v-for="opt in LIFE_GOAL_STATUS_OPTIONS"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          />
        </el-select>
      </div>

      <div v-if="isGoalsLoading" class="text-center text-sm text-gray-400 dark:text-gray-500">
        載入中…
      </div>
      <BaseLoadError v-else-if="goalsLoadError" @retry="fetchGoals" />
      <div
        v-else-if="goals.length === 0"
        class="text-center text-sm text-gray-400 dark:text-gray-500"
      >
        還沒有目標，設一個試試看。
      </div>
      <div v-else class="space-y-2">
        <div
          v-for="{ goal, progress } in goalsWithProgress"
          :key="goal.id"
          class="rounded-xl border border-gray-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-800/50"
        >
          <div class="flex items-start justify-between gap-2">
            <div class="min-w-0 flex-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="truncate font-medium text-gray-700 dark:text-gray-200">{{
                  goal.title
                }}</span>
                <el-tag :type="goalStatusOption(goal.status)?.tagType" size="small">
                  {{ goalStatusOption(goal.status)?.label }}
                </el-tag>
              </div>
              <p class="mt-1 text-xs text-gray-400 dark:text-gray-500">
                {{ personLabel(goal.person_id) }}
                <template v-if="goalCountdownLabel(goal)">
                  ・<span :class="goalIsOverdue(goal) ? 'text-red-500 dark:text-red-400' : ''">{{
                    goalCountdownLabel(goal)
                  }}</span>
                  （{{ goal.target_date }}）
                </template>
              </p>
            </div>
            <div class="flex shrink-0 gap-1">
              <el-button text size="small" @click="openEditGoal(goal)">編輯</el-button>
              <el-button text size="small" type="danger" @click="deleteGoal(goal)">刪除</el-button>
            </div>
          </div>

          <div v-if="progress" class="mt-3">
            <div class="flex items-center gap-2">
              <el-progress :percentage="progress.percent" :stroke-width="8" class="flex-1" />
              <span class="shrink-0 text-xs text-gray-500 dark:text-gray-400">
                {{ goal.current_quantity }} / {{ goal.target_quantity }} {{ goal.quantity_unit }}
              </span>
            </div>
            <div class="mt-1 flex items-center justify-between">
              <p class="text-xs text-gray-400 dark:text-gray-500">
                <template v-if="progress.weeklyPace">
                  每週約需 {{ progress.weeklyPace }} {{ goal.quantity_unit }}
                </template>
              </p>
              <div class="flex items-center gap-1">
                <el-button
                  size="small"
                  circle
                  :aria-label="`減少 ${goal.quantity_step ?? 1} ${goal.quantity_unit ?? ''}`"
                  @click="bumpGoalQuantity(goal, -(goal.quantity_step ?? 1))"
                >
                  <el-icon><i-ep-minus /></el-icon>
                </el-button>
                <el-button
                  size="small"
                  circle
                  type="primary"
                  :aria-label="`增加 ${goal.quantity_step ?? 1} ${goal.quantity_unit ?? ''}`"
                  @click="bumpGoalQuantity(goal, goal.quantity_step ?? 1)"
                >
                  <el-icon><i-ep-plus /></el-icon>
                </el-button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div
        v-if="goals.length > 0 && goalsTotal > (queryParams.per_page || 50)"
        class="flex justify-center pt-4 pb-2"
      >
        <el-pagination
          layout="prev, pager, next"
          small
          background
          :total="goalsTotal"
          :page-size="queryParams.per_page"
          :current-page="queryParams.page"
          @current-change="changeGoalsPage"
        />
      </div>
    </div>

    <PersonFormDialog
      v-model="personDialogVisible"
      :edit-item="editingPerson"
      :loading="isPersonSaving"
      @submit="handlePersonSubmit"
    />
    <LifeGoalFormDialog
      v-model="goalDialogVisible"
      :edit-item="editingGoal"
      :people="people"
      :loading="isGoalSaving"
      @submit="handleGoalSubmit"
    />
  </div>
</template>
