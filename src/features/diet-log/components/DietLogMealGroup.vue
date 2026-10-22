<script setup lang="ts">
import { NUTRITION_INPUT } from '@/config/inputPrecision'
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { formatCalories, formatServingCount } from '@/features/diet-log/utils/nutrition'
import type { DietLogItem } from '../types'

const props = defineProps<{
  title: string
  items: DietLogItem[]
  icon: string
  color: string
  loading: boolean
  /** 顯示該餐的「推薦」入口（有食物推薦模組才給） */
  canRecommend?: boolean
}>()

const isMealIconImageUrl = computed(() => isIconImageUrlString(props.icon))

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'recommend'): void
  (e: 'delete', id: number): void
  (e: 'update', id: number, servingCount: number): void
}>()

const editingId = ref<number | null>(null)
const tempServing = ref<number | null>(1)

const addLog = (): void => {
  if (!props.loading) emit('add')
}

const deleteLog = (id: number): void => {
  if (!props.loading) emit('delete', id)
}

const startEdit = (item: DietLogItem): void => {
  if (props.loading) return
  editingId.value = item.id
  tempServing.value = item.serving_count
}

const confirmEdit = (): void => {
  if (tempServing.value === null || !Number.isFinite(tempServing.value) || tempServing.value <= 0)
    return
  if (!props.loading && editingId.value !== null) {
    emit('update', editingId.value, tempServing.value)
    editingId.value = null
  }
}
</script>

<template>
  <div class="space-y-3" :aria-busy="loading">
    <div class="flex justify-between items-center px-1">
      <h3 class="font-bold text-gray-800 dark:text-gray-100 flex items-center gap-3 text-lg">
        <div
          :class="`w-8 h-8 rounded-xl ${color} bg-opacity-20 flex items-center justify-center text-lg overflow-hidden shrink-0`"
        >
          <img
            loading="lazy"
            decoding="async"
            v-if="isMealIconImageUrl"
            :src="icon"
            alt=""
            class="h-full w-full object-contain p-0.5"
          />
          <span v-else>{{ icon }}</span>
        </div>
        {{ title }}
      </h3>

      <div class="flex items-center gap-3">
        <div v-if="items.length > 0" class="text-xs font-bold text-gray-400 hidden sm:block">
          共
          {{ formatCalories(items.reduce((sum, i) => sum + i.logged_calories, 0)) }} kcal
        </div>

        <button
          v-if="canRecommend"
          type="button"
          :aria-label="`推薦${title}`"
          :disabled="loading"
          data-test="meal-recommend"
          @click="emit('recommend')"
          class="text-xs font-bold text-amber-600 bg-amber-50 dark:bg-amber-900/30 dark:text-amber-400 px-2 py-1.5 rounded-lg hover:bg-amber-100 transition-colors flex items-center gap-1"
        >
          <el-icon><i-ep-magic-stick /></el-icon>
          <span class="hidden sm:inline">推薦</span>
        </button>

        <button
          type="button"
          :aria-label="`紀錄${title}`"
          :disabled="loading"
          @click="addLog"
          class="text-xs font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 dark:text-indigo-400 px-2 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors flex items-center gap-1"
        >
          <el-icon><i-ep-plus /></el-icon>
          <span class="hidden sm:inline">紀錄</span>
        </button>
      </div>
    </div>

    <div
      v-if="items.length > 0"
      class="bg-white dark:bg-zinc-800 rounded-2xl border border-gray-100 dark:border-zinc-700 overflow-hidden shadow-sm"
    >
      <BaseListItem
        v-for="item in items"
        :key="item.id"
        class="border-b! border-gray-50 dark:border-zinc-700/50 last:border-0"
      >
        <template #prefix>
          <div :class="`w-1.5 h-8 rounded-full ${color.replace('bg-', 'bg-')}`"></div>
        </template>

        <div class="flex-1 min-w-0 pr-2">
          <FoodNameBrandStack
            :name="item.snapshot_food_name"
            :brand="item.snapshot_brand"
            tag-class="font-bold text-gray-800 dark:text-gray-100 leading-snug"
          />

          <div v-if="editingId === item.id" class="flex items-center gap-2 mt-1" @click.stop>
            <el-input-number
              v-model="tempServing"
              :aria-label="`${item.snapshot_food_name} 份數`"
              :min="0.01"
              v-bind="NUTRITION_INPUT.servingCount"
              size="small"
              class="w-25!"
            />
            <button
              type="button"
              :aria-label="`確認更新 ${item.snapshot_food_name}`"
              :disabled="loading"
              @click="confirmEdit"
              class="p-1 bg-green-100 text-green-600 rounded-md hover:bg-green-200"
            >
              <el-icon><i-ep-check /></el-icon>
            </button>
          </div>

          <button
            v-else
            type="button"
            :aria-label="`編輯 ${item.snapshot_food_name} 份數`"
            :disabled="loading"
            class="block text-xs text-gray-400 mt-1 cursor-pointer hover:text-indigo-500 transition-colors"
            @click="startEdit(item)"
          >
            <span>× {{ formatServingCount(item.serving_count) }}</span>
          </button>
        </div>

        <template #suffix>
          <div class="flex items-center gap-4">
            <div class="text-right">
              <span class="block font-black text-gray-700 dark:text-gray-200 text-lg leading-none">
                {{ formatCalories(item.logged_calories) }}
              </span>
              <span class="text-[10px] text-gray-400 uppercase font-bold tracking-wider">kcal</span>
            </div>

            <BaseListActions @edit="startEdit(item)" @delete="deleteLog(item.id)" />
          </div>
        </template>
      </BaseListItem>
    </div>

    <button
      v-else
      type="button"
      :aria-label="`紀錄${title}`"
      :disabled="loading"
      @click="addLog"
      class="w-full h-16 border-2 border-dashed border-gray-100 dark:border-zinc-800 rounded-2xl flex items-center justify-center text-gray-400 text-sm cursor-pointer hover:border-indigo-200 hover:text-indigo-400 hover:bg-indigo-50/30 transition-all gap-2 group disabled:cursor-wait disabled:opacity-50"
    >
      <el-icon class="text-lg group-hover:scale-110 transition-transform"><i-ep-plus /></el-icon>
      <span class="text-xs font-bold">紀錄{{ title }}</span>
    </button>
  </div>
</template>
