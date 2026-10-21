<script setup lang="ts">
import type { FoodOptionItem } from '@/features/food-library/types'
import { MAX_FILTER_ITEMS } from '../constants'
import type { Allergen, FilterSelection, VendorChannel, VendorChannelGroup } from '../types'

const props = defineProps<{
  selection: FilterSelection
  allergenOptions: FoodOptionItem[]
  channelOptions: FoodOptionItem[]
  categoryOptions: Array<{ id: number; name: string }>
  vendorGroups: VendorChannelGroup[]
  vendorLimitReached: boolean
  channelLimitReached: boolean
  categoryLimitReached: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle-allergen', value: Allergen, checked: boolean): void
  (e: 'toggle-vendor', id: number, checked: boolean): void
  (e: 'toggle-channel', value: VendorChannel, checked: boolean): void
  (e: 'toggle-category', id: number, checked: boolean): void
}>()

const advancedOpen = ref<string[]>([])

const isVendorDisabled = (id: number): boolean =>
  props.vendorLimitReached && !props.selection.vendorIds.includes(id)
const isChannelDisabled = (value: string): boolean =>
  props.channelLimitReached && !props.selection.channels.includes(value as VendorChannel)
const isCategoryDisabled = (id: number): boolean =>
  props.categoryLimitReached && !props.selection.excludeCategoryIds.includes(id)
</script>

<template>
  <section class="space-y-4 rounded-2xl bg-white dark:bg-zinc-900 p-4 shadow-sm" aria-label="篩選">
    <h2 class="text-lg font-bold text-slate-800 dark:text-gray-100">篩選</h2>

    <div class="space-y-1" data-testid="allergen-filter">
      <h3 class="font-bold text-slate-700 dark:text-gray-200">排除過敏原</h3>
      <p class="text-xs text-slate-500 dark:text-gray-400">
        依資料庫標示排除；過敏原資料不明的食物也會被排除
      </p>
      <div class="flex flex-wrap gap-x-4 gap-y-1">
        <el-checkbox
          v-for="option in allergenOptions"
          :key="option.value"
          :model-value="selection.excludeAllergens.includes(option.value as Allergen)"
          @update:model-value="
            (checked) => emit('toggle-allergen', option.value as Allergen, checked === true)
          "
        >
          {{ option.label }}
        </el-checkbox>
      </div>
    </div>

    <div class="space-y-2" data-testid="vendor-filter">
      <h3 class="font-bold text-slate-700 dark:text-gray-200">只看這些 Vendor</h3>
      <p class="text-xs text-slate-500 dark:text-gray-400">
        最多 {{ MAX_FILTER_ITEMS }} 個，不勾代表不限制
      </p>
      <p v-if="vendorLimitReached" class="text-xs text-amber-600 dark:text-amber-400">
        已選滿 {{ MAX_FILTER_ITEMS }} 個，取消其中一個才能再選
      </p>
      <div v-for="group in vendorGroups" :key="group.channel" class="space-y-1">
        <p class="text-sm font-bold text-slate-500 dark:text-gray-400">{{ group.label }}</p>
        <div class="flex flex-wrap gap-x-4 gap-y-1">
          <el-checkbox
            v-for="vendor in group.vendors"
            :key="vendor.id"
            :model-value="selection.vendorIds.includes(vendor.id)"
            :disabled="isVendorDisabled(vendor.id)"
            @update:model-value="(checked) => emit('toggle-vendor', vendor.id, checked === true)"
          >
            {{ group.label }} › {{ vendor.name }}
          </el-checkbox>
        </div>
      </div>
    </div>

    <el-collapse v-model="advancedOpen">
      <el-collapse-item title="進階篩選" name="advanced">
        <div class="space-y-4">
          <div class="space-y-1" data-testid="channel-filter">
            <h3 class="font-bold text-slate-700 dark:text-gray-200">只看這些通路</h3>
            <p class="text-xs text-slate-500 dark:text-gray-400">
              最多 {{ MAX_FILTER_ITEMS }} 個，不勾代表不限制
            </p>
            <p v-if="channelLimitReached" class="text-xs text-amber-600 dark:text-amber-400">
              已選滿 {{ MAX_FILTER_ITEMS }} 個，取消其中一個才能再選
            </p>
            <div class="flex flex-wrap gap-x-4 gap-y-1">
              <el-checkbox
                v-for="option in channelOptions"
                :key="option.value"
                :model-value="selection.channels.includes(option.value as VendorChannel)"
                :disabled="isChannelDisabled(option.value)"
                @update:model-value="
                  (checked) =>
                    emit('toggle-channel', option.value as VendorChannel, checked === true)
                "
              >
                {{ option.label }}
              </el-checkbox>
            </div>
          </div>

          <div class="space-y-1" data-testid="category-filter">
            <h3 class="font-bold text-slate-700 dark:text-gray-200">排除這些分類</h3>
            <p class="text-xs text-slate-500 dark:text-gray-400">最多 {{ MAX_FILTER_ITEMS }} 個</p>
            <p v-if="categoryLimitReached" class="text-xs text-amber-600 dark:text-amber-400">
              已選滿 {{ MAX_FILTER_ITEMS }} 個，取消其中一個才能再選
            </p>
            <div class="flex flex-wrap gap-x-4 gap-y-1">
              <el-checkbox
                v-for="category in categoryOptions"
                :key="category.id"
                :model-value="selection.excludeCategoryIds.includes(category.id)"
                :disabled="isCategoryDisabled(category.id)"
                @update:model-value="
                  (checked) => emit('toggle-category', category.id, checked === true)
                "
              >
                {{ category.name }}
              </el-checkbox>
            </div>
          </div>
        </div>
      </el-collapse-item>
    </el-collapse>
  </section>
</template>
