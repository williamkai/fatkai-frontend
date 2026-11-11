<script setup lang="ts">
/** 商品規格編輯：v-model 綁規格列，可新增、移除與拖曳排序；清單順序即前台顯示順序。 */
import draggable from 'vuedraggable'

import type { ProductVariantFormRow } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: ProductVariantFormRow[]
    maxCount?: number
    disabled?: boolean
  }>(),
  { maxCount: 50, disabled: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: ProductVariantFormRow[]): void
}>()

const NAME_MAX_LENGTH = 50
const MAX_PRICE = 9_999_999

let keySeed = 0
const nextKey = (): string => `new-${Date.now()}-${keySeed++}`

const rows = computed<ProductVariantFormRow[]>({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const patchRow = (key: string, patch: Partial<ProductVariantFormRow>): void => {
  rows.value = rows.value.map((row) => (row.key === key ? { ...row, ...patch } : row))
}

const addRow = (): void => {
  rows.value = [...rows.value, { key: nextKey(), id: null, name: '', price: null, is_listed: true }]
}

const removeRow = (key: string): void => {
  rows.value = rows.value.filter((row) => row.key !== key)
}
</script>

<template>
  <div class="w-full space-y-2">
    <draggable
      v-model="rows"
      item-key="key"
      :disabled="disabled"
      handle=".variant-drag-handle"
      ghost-class="opacity-40"
      :animation="150"
      tag="ul"
      class="space-y-2"
    >
      <template #item="{ element: row }: { element: ProductVariantFormRow }">
        <li
          class="flex flex-wrap items-center gap-2 rounded-lg border border-gray-100 p-2 dark:border-zinc-700"
        >
          <button
            type="button"
            class="variant-drag-handle cursor-grab px-1 text-gray-400"
            aria-label="拖曳調整規格順序"
          >
            ⠿
          </button>
          <el-input
            :model-value="row.name"
            :maxlength="NAME_MAX_LENGTH"
            :disabled="disabled"
            placeholder="規格名稱，例如：藍色"
            class="min-w-32 flex-1"
            @update:model-value="(value: string) => patchRow(row.key, { name: value })"
          />
          <el-input-number
            :model-value="row.price ?? undefined"
            :min="1"
            :max="MAX_PRICE"
            :precision="0"
            :controls="false"
            :disabled="disabled"
            placeholder="價格"
            class="w-28!"
            @update:model-value="
              (value: number | undefined) => patchRow(row.key, { price: value ?? null })
            "
          />
          <el-switch
            :model-value="row.is_listed"
            :disabled="disabled"
            :aria-label="`切換規格 ${row.name || '未命名'} 的上架狀態`"
            active-text="上架"
            @update:model-value="
              (value: string | number | boolean) => patchRow(row.key, { is_listed: value === true })
            "
          />
          <el-button
            size="small"
            type="danger"
            plain
            :disabled="disabled || rows.length <= 1"
            @click="removeRow(row.key)"
          >
            移除
          </el-button>
        </li>
      </template>
    </draggable>

    <div class="flex items-center gap-3">
      <el-button size="small" :disabled="disabled || rows.length >= maxCount" @click="addRow">
        新增規格
      </el-button>
      <p class="text-xs text-gray-400">至少一筆；拖曳 ⠿ 調整順序，價格為新台幣整數元</p>
    </div>
  </div>
</template>
