<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { resolveApiUrl } from '@/core/utils/url'
import {
  resolveExercisePartDotColor,
  resolveExercisePartIcon,
} from '../constants/exercisePartIcons'
import type { ExerciseItem } from '../types'

const props = withDefaults(
  defineProps<{
    exercise: ExerciseItem
    /** 未傳則依 exercise.part 自動對應圖示 */
    icon?: string
    /** 離線模式下由外層算好「這筆能不能在本機直接刪除」，蓋過下方線上模式的 canDelete 判斷；
     *  線上模式不傳，維持既有的 creator/admin 判斷 */
    localDeletable?: boolean
  }>(),
  {
    // Vue 對 optional boolean prop 完全沒傳時預設會 coerce 成 false，不是 undefined；
    // 這裡要保留三態語意（undefined = 走線上 canDelete 判斷），必須明確給 undefined 當預設值。
    localDeletable: undefined,
  },
)

const displayIcon = computed(() => {
  if (props.exercise.image_url) {
    return resolveApiUrl(props.exercise.image_url)
  }

  return props.icon ?? resolveExercisePartIcon(props.exercise.part)
})

const isIconImageUrl = computed(() => isIconImageUrlString(displayIcon.value))

const emit = defineEmits<{
  (e: 'edit', item: ExerciseItem): void
  (e: 'delete', id: number): void
}>()

const authStore = useAuthStore()
const canDelete = computed(() => {
  if (props.localDeletable !== undefined) return props.localDeletable
  if (authStore.isAdmin) return true
  const myId = authStore.user?.id
  const creatorId = props.exercise.creator_id
  return myId != null && creatorId != null && creatorId === myId
})

const partColorClass = computed(() => resolveExercisePartDotColor(props.exercise.part))
</script>

<template>
  <BaseListItem>
    <template #prefix>
      <div
        class="w-10 h-10 rounded-full bg-orange-50 dark:bg-orange-900/20 flex items-center justify-center text-lg relative overflow-hidden shrink-0"
      >
        <el-image
          v-if="isIconImageUrl"
          :src="displayIcon"
          :preview-src-list="[displayIcon]"
          preview-teleported
          fit="contain"
          alt=""
          class="h-full w-full p-0.5"
        />
        <span v-else>{{ displayIcon }}</span>
        <div
          :class="`absolute -bottom-1 -right-1 w-3 h-3 rounded-full border-2 border-white dark:border-zinc-800 ${partColorClass}`"
        ></div>
      </div>
    </template>

    <div class="grid grid-cols-12 gap-4 items-center">
      <div class="col-span-12 sm:col-span-5">
        <div class="flex items-center gap-2">
          <h3 class="font-bold text-gray-900 dark:text-gray-100 truncate">
            {{ exercise.name }}
          </h3>
          <el-icon v-if="!exercise.is_public" class="text-amber-500 text-xs">
            <i-ep-lock />
          </el-icon>
        </div>
        <p class="text-xs text-gray-400">{{ exercise.exercise_type || '未分類器材' }}</p>
      </div>

      <div class="col-span-6 sm:col-span-3">
        <span
          class="inline-block px-2 py-0.5 rounded text-[10px] font-bold bg-gray-100 dark:bg-zinc-700 text-gray-500 dark:text-gray-300"
        >
          {{ exercise.part || '全身' }}
        </span>
      </div>

      <div class="col-span-6 sm:col-span-4 text-xs text-gray-400 truncate">
        {{ exercise.description || '無描述' }}
      </div>
    </div>

    <template #suffix>
      <BaseListActions
        :show-delete="canDelete"
        @edit="emit('edit', exercise)"
        @delete="emit('delete', exercise.id)"
      />
    </template>
  </BaseListItem>
</template>
