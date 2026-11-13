<script setup lang="ts">
/**
 * 底部（桌面為右側）選擇抽屜的純外觀骨架：關閉鈕、標題列、可選工具列與捲動內容區。
 * 不含任何資料或業務邏輯；標題、工具列與內容由 slots 提供。
 */
defineProps<{
  visible: boolean
  /** el-drawer 的 title，供無障礙名稱使用 */
  title: string
  closeLabel: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
}>()

const close = (): void => emit('update:visible', false)
</script>

<template>
  <el-drawer
    :model-value="visible"
    @update:model-value="close"
    :title="title"
    direction="btt"
    size="85%"
    :with-header="false"
    append-to-body
    class="w-full! md:w-125! left-auto! right-0! rounded-tl-3xl! rounded-l-2xl! no-header-drawer bg-(--bg-muted)!"
  >
    <div class="flex flex-col h-full bg-(--bg-muted) text-(--text-primary)">
      <div class="flex-none bg-(--bg-overlay) border-b border-(--border-overlay) z-20">
        <div class="flex items-center justify-between px-4 h-14">
          <button
            type="button"
            :aria-label="closeLabel"
            @click="close"
            class="p-2 -ml-2 rounded-full hover:bg-(--bg-hover) transition-colors"
          >
            <el-icon class="text-xl text-(--text-secondary)"><i-ep-close /></el-icon>
          </button>
          <h2 class="font-bold text-lg flex items-center gap-2">
            <slot name="title" />
          </h2>
          <div class="w-8"></div>
        </div>
        <slot name="toolbar" />
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
        <slot />
      </div>
    </div>
  </el-drawer>
</template>
