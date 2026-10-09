<script setup lang="ts">
import { useMediaQuery } from '@/core/device/useMediaQuery'
import type { FoodCategory, FoodOptionItem, FoodVendor } from '../types'

interface Props {
  visible: boolean
  /** 目前已套用的篩選；抽屜內的選擇只是草稿，按「套用」才會送出 */
  channel?: string
  vendorId?: number
  categoryId?: number
  vendors: FoodVendor[]
  channelOptions: FoodOptionItem[]
  categories: FoodCategory[]
}

export interface FoodFilterSelection {
  channel?: string
  vendorId?: number
  categoryId?: number
}

const props = withDefaults(defineProps<Props>(), {
  channel: undefined,
  vendorId: undefined,
  categoryId: undefined,
})

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'apply', val: FoodFilterSelection): void
}>()

// 桌面從右側滑出，手機從底部滑出
const isDesktop = useMediaQuery('(min-width: 768px)')

const draftChannel = ref<string | undefined>()
const draftVendorId = ref<number | undefined>()
const draftCategoryId = ref<number | undefined>()

// 每次開啟都以目前已套用的篩選為起點，關閉不套用則草稿作廢
watch(
  () => props.visible,
  (visible) => {
    if (!visible) return
    draftChannel.value = props.channel
    draftVendorId.value = props.vendorId
    draftCategoryId.value = props.categoryId
  },
  { immediate: true },
)

// 選了通路就只列出該通路的廠商
const vendorOptions = computed(() =>
  draftChannel.value
    ? props.vendors.filter((vendor) => vendor.channel === draftChannel.value)
    : props.vendors,
)

const hasDraft = computed(
  () =>
    draftChannel.value !== undefined ||
    draftVendorId.value !== undefined ||
    draftCategoryId.value !== undefined,
)

const toggle = <T,>(current: T | undefined, value: T): T | undefined =>
  current === value ? undefined : value

const selectChannel = (value: string): void => {
  draftChannel.value = toggle(draftChannel.value, value)
  // 已選的廠商不屬於新通路時一併清掉，避免篩出必然為空的組合
  const selected = props.vendors.find((vendor) => vendor.id === draftVendorId.value)
  if (draftChannel.value && selected && selected.channel !== draftChannel.value) {
    draftVendorId.value = undefined
  }
}

const reset = (): void => {
  draftChannel.value = undefined
  draftVendorId.value = undefined
  draftCategoryId.value = undefined
}

const apply = (): void => {
  emit('apply', {
    channel: draftChannel.value,
    vendorId: draftVendorId.value,
    categoryId: draftCategoryId.value,
  })
  emit('update:visible', false)
}

const pillClass = (active: boolean): string =>
  active
    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-500/30'
    : 'bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700'

const PILL_BASE =
  'px-3.5 py-1.5 rounded-full text-sm font-bold border transition-all active:scale-95'
</script>

<template>
  <el-drawer
    :model-value="visible"
    :direction="isDesktop ? 'rtl' : 'btt'"
    :size="isDesktop ? '400px' : '75%'"
    :with-header="false"
    append-to-body
    title="篩選食物"
    class="max-md:rounded-t-3xl! bg-gray-50! dark:bg-zinc-950!"
    @update:model-value="emit('update:visible', $event)"
  >
    <div class="flex flex-col h-full text-gray-800 dark:text-zinc-100">
      <div class="flex-none flex items-center justify-between h-12">
        <h2 class="font-bold text-lg">篩選食物</h2>
        <button
          type="button"
          class="text-sm font-bold px-2 py-1 rounded-lg transition-colors"
          :class="hasDraft ? 'text-indigo-600' : 'text-gray-300 dark:text-zinc-600'"
          :disabled="!hasDraft"
          @click="reset"
        >
          重設
        </button>
      </div>

      <div class="flex-1 overflow-y-auto space-y-5 pb-4">
        <section v-if="channelOptions.length > 0" aria-label="通路">
          <h3 class="text-xs font-bold text-gray-400 mb-2">通路</h3>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="option in channelOptions"
              :key="option.value"
              type="button"
              :class="[PILL_BASE, pillClass(draftChannel === option.value)]"
              :aria-pressed="draftChannel === option.value"
              @click="selectChannel(option.value)"
            >
              {{ option.label }}
            </button>
          </div>
        </section>

        <section v-if="vendorOptions.length > 0" aria-label="廠商">
          <h3 class="text-xs font-bold text-gray-400 mb-2">廠商</h3>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="vendor in vendorOptions"
              :key="vendor.id"
              type="button"
              :class="[PILL_BASE, pillClass(draftVendorId === vendor.id)]"
              :aria-pressed="draftVendorId === vendor.id"
              @click="draftVendorId = toggle(draftVendorId, vendor.id)"
            >
              {{ vendor.name }}
            </button>
          </div>
        </section>

        <section v-if="categories.length > 0" aria-label="分類">
          <h3 class="text-xs font-bold text-gray-400 mb-2">分類</h3>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="category in categories"
              :key="category.id"
              type="button"
              :class="[PILL_BASE, pillClass(draftCategoryId === category.id)]"
              :aria-pressed="draftCategoryId === category.id"
              @click="draftCategoryId = toggle(draftCategoryId, category.id)"
            >
              {{ category.name }}
            </button>
          </div>
        </section>
      </div>

      <div class="flex-none pt-2 flex gap-2">
        <button
          type="button"
          class="flex-none px-5 py-3 rounded-2xl border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-zinc-300 font-bold"
          @click="emit('update:visible', false)"
        >
          取消
        </button>
        <button
          type="button"
          class="flex-1 py-3 rounded-2xl bg-indigo-600 text-white font-bold active:scale-[0.98] transition-transform"
          @click="apply"
        >
          套用
        </button>
      </div>
    </div>
  </el-drawer>
</template>
