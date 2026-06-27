<script setup lang="ts">
import { SITE_DOMAIN } from '@/core/constants'
import { computed, ref } from 'vue'

const dismissed = ref(false)

const isLegacyHost = computed(() => {
  const { hostname } = window.location
  return hostname === SITE_DOMAIN.legacyHost || hostname.endsWith(`.${SITE_DOMAIN.legacyHost}`)
})

const isDevPreview = computed(
  () =>
    import.meta.env.DEV &&
    new URLSearchParams(window.location.search).get('previewDomainNotice') === '1',
)

const isVisible = computed(() => (isLegacyHost.value || isDevPreview.value) && !dismissed.value)

const canonicalUrl = computed(() => {
  const { pathname, search, hash } = window.location
  return `${SITE_DOMAIN.canonicalOrigin}${pathname}${search}${hash}`
})

function handleClose(): void {
  dismissed.value = true
}
</script>

<template>
  <div v-if="isVisible" class="max-w-5xl 2xl:max-w-6xl mx-auto mb-8 sm:mb-10">
    <el-alert type="info" show-icon closable @close="handleClose">
      <template #title>
        <span class="text-base sm:text-lg font-bold">網址已搬家，請改用新域名</span>
      </template>
      <div class="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-gray-200 mt-2">
        <p v-if="isDevPreview" class="mb-2 text-xs font-medium text-amber-600 dark:text-amber-400">
          開發預覽模式（正式環境僅在 fatkai.top 顯示）
        </p>
        <p class="mb-3">
          部分公司或學校網路會封鎖 <strong>.top</strong> 頂級域名，導致無法正常開啟本站。本站已啟用
          <strong>fatkai.idv.tw</strong>，功能與資料完全相同，建議將書籤與常用連結改為新網址。
        </p>
        <a
          :href="canonicalUrl"
          class="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300 underline underline-offset-4"
        >
          前往 fatkai.idv.tw
        </a>
      </div>
    </el-alert>
  </div>
</template>
