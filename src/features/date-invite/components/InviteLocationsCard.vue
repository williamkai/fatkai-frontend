<script setup lang="ts">
import draggable from 'vuedraggable'
import type {
  InviteLocationInput,
  InviteLocationRead,
  Location,
  UpdateInviteLocationsData,
} from '../types'
import { safeHttpUrl } from '../utils/safeHttpUrl'

const props = defineProps<{
  locations: InviteLocationRead[]
  /** host 地點庫全部項目，用於「新增候選地點」的下拉選單（會排除已是候選地點的項目） */
  locationOptions: Location[]
  /** 只有任務 status=open 時才能操作候選地點，定案後不顯示編輯／新增／移除入口 */
  editable: boolean
  isSaving?: boolean
  onSave: (data: UpdateInviteLocationsData) => Promise<boolean>
  onAdd: (data: InviteLocationInput) => Promise<boolean>
  onRemove: (inviteLocationId: number) => Promise<boolean>
}>()

const isEditing = ref(false)
const draft = ref<InviteLocationRead[]>([])
let snapshot: InviteLocationRead[] = []

const addableOptions = computed(() => {
  const usedLocationIds = new Set(props.locations.map((loc) => loc.location.id))
  return props.locationOptions.filter((loc) => !usedLocationIds.has(loc.id))
})
const newLocationId = ref<number | null>(null)

/** 新增／移除候選地點各自獨立呼叫 API、立即生效，跟「編輯文案／順序」的草稿流程是兩件事，
 * 不共用同一個進入點；編輯模式期間會停用這兩個操作，避免跟尚未儲存的草稿互相打架。 */
async function handleAdd(): Promise<void> {
  if (newLocationId.value === null) return
  const success = await props.onAdd({ location_id: newLocationId.value, custom_message: null })
  if (success) newLocationId.value = null
}

async function handleRemove(inviteLocationId: number): Promise<void> {
  await props.onRemove(inviteLocationId)
}

const sortedLocations = computed(() =>
  [...props.locations].sort((a, b) => a.sort_order - b.sort_order),
)

/** 讀取當下 props.locations（同步、不受 watcher 排程時機影響）重建 draft */
function syncDraftFromProps(): void {
  draft.value = sortedLocations.value.map((loc) => ({ ...loc }))
}

watch(
  () => props.locations,
  () => {
    if (!isEditing.value) syncDraftFromProps()
  },
  { immediate: true },
)

function startEdit(): void {
  snapshot = sortedLocations.value.map((loc) => ({ ...loc }))
  syncDraftFromProps()
  isEditing.value = true
}

function cancelEdit(): void {
  draft.value = snapshot.map((loc) => ({ ...loc }))
  isEditing.value = false
}

function updateMessage(locationId: number, value: string): void {
  const loc = draft.value.find((item) => item.id === locationId)
  if (loc) loc.custom_message = value || null
}

async function handleSave(): Promise<void> {
  if (props.isSaving) return

  const changedLocations = draft.value.filter((loc) => {
    const original = snapshot.find((item) => item.id === loc.id)
    return original && original.custom_message !== loc.custom_message
  })
  const orderChanged = draft.value.some((loc, index) => loc.id !== snapshot[index]?.id)

  const data: UpdateInviteLocationsData = {}
  if (changedLocations.length > 0) {
    data.locations = changedLocations.map((loc) => ({
      invite_location_id: loc.id,
      custom_message: loc.custom_message,
    }))
  }
  if (orderChanged) {
    data.order = draft.value.map((loc) => loc.id)
  }

  if (!data.locations && !data.order) {
    isEditing.value = false
    return
  }

  const success = await props.onSave(data)
  if (success) {
    isEditing.value = false
    syncDraftFromProps()
  }
}
</script>

<template>
  <BaseCard>
    <div class="flex items-center justify-between mb-3">
      <h3 class="font-bold">候選地點</h3>
      <div v-if="editable" class="flex gap-2">
        <template v-if="isEditing">
          <el-button size="small" :disabled="isSaving" @click="cancelEdit">取消</el-button>
          <el-button
            data-test="save-locations"
            size="small"
            type="primary"
            :loading="isSaving"
            @click="handleSave"
          >
            儲存
          </el-button>
        </template>
        <el-button
          v-else
          data-test="start-edit-locations"
          size="small"
          type="primary"
          plain
          :disabled="isSaving"
          @click="startEdit"
        >
          編輯
        </el-button>
      </div>
    </div>

    <p v-if="isEditing" class="text-xs text-gray-400 mb-2">
      拖曳
      <el-icon class="align-middle"><i-ep-rank /></el-icon>
      可調整順序，改完文案跟順序後記得按「儲存」
    </p>

    <draggable
      v-model="draft"
      item-key="id"
      :disabled="!isEditing"
      handle=".location-drag-handle"
      ghost-class="opacity-40"
      :animation="150"
      tag="ul"
      class="space-y-2"
    >
      <template #item="{ element: loc }: { element: InviteLocationRead }">
        <li
          class="flex items-start gap-2 border border-gray-100 dark:border-zinc-700 rounded-lg p-3"
          :class="{ 'border-green-400 bg-green-50 dark:bg-green-900/10': loc.is_finalized }"
        >
          <span
            v-if="isEditing"
            class="location-drag-handle cursor-grab active:cursor-grabbing text-gray-300 dark:text-gray-600 hover:text-gray-400 shrink-0 mt-1"
          >
            <el-icon><i-ep-rank /></el-icon>
          </span>
          <img
            v-if="loc.location.image_url"
            :src="loc.location.image_url"
            alt=""
            class="h-12 w-12 rounded-lg object-cover border border-gray-200 dark:border-zinc-700 shrink-0"
          />
          <div class="min-w-0 flex-1">
            <p class="font-bold break-words">
              {{ loc.location.name }}
              <el-tag v-if="loc.is_finalized" type="success" size="small" class="ml-2">定案</el-tag>
            </p>
            <p v-if="loc.location.address" class="text-xs text-gray-400 break-words">
              {{ loc.location.address }}
            </p>
            <a
              v-if="safeHttpUrl(loc.location.map_url)"
              :href="safeHttpUrl(loc.location.map_url)"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-flex items-center gap-1 text-xs text-indigo-500 hover:underline mt-1"
            >
              <el-icon><i-ep-map-location /></el-icon>
              查看地圖
            </a>

            <el-input
              v-if="isEditing"
              data-test="location-message-input"
              :model-value="loc.custom_message ?? ''"
              type="textarea"
              :rows="2"
              maxlength="1000"
              show-word-limit
              placeholder="客製化文案（選填，訪客選中此地點時會看到）"
              class="mt-1"
              @update:model-value="(value: string) => updateMessage(loc.id, value)"
            />
            <p v-else-if="loc.custom_message" class="text-xs text-gray-500 mt-1 break-words">
              {{ loc.custom_message }}
            </p>
          </div>
          <el-button
            v-if="editable"
            data-test="remove-location"
            :aria-label="`移除候選地點：${loc.location.name}`"
            size="small"
            circle
            type="danger"
            plain
            :disabled="isSaving || isEditing || locations.length <= 1"
            :title="
              isEditing
                ? '編輯中無法移除，請先按「取消」或「儲存」'
                : locations.length <= 1
                  ? '任務至少需保留一筆候選地點'
                  : ''
            "
            @click="handleRemove(loc.id)"
          >
            <el-icon><i-ep-delete /></el-icon>
          </el-button>
        </li>
      </template>
    </draggable>

    <div v-if="editable" class="flex items-center gap-2 mt-4">
      <el-select
        v-model="newLocationId"
        placeholder="從地點庫選一個加入候選地點"
        filterable
        :disabled="isSaving || isEditing"
        class="flex-1"
      >
        <el-option
          v-for="option in addableOptions"
          :key="option.id"
          :label="option.name"
          :value="option.id"
        />
      </el-select>
      <el-button
        data-test="add-location"
        :disabled="isSaving || isEditing || newLocationId === null"
        :loading="isSaving"
        @click="handleAdd"
      >
        新增
      </el-button>
    </div>
    <p v-if="editable && isEditing" class="text-xs text-gray-400 mt-1">
      編輯期間無法新增／移除候選地點，請先按「取消」或「儲存」
    </p>
  </BaseCard>
</template>
