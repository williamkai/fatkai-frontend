<script setup lang="ts">
import type { NoteGuideType } from '@/features/note/types'
import type { RouteLocationRaw } from 'vue-router'

const props = defineProps<{
  /** 要查詢的導覽類型（模組代碼或情境主題） */
  type: NoteGuideType
  /** 沒有導覽文章或讀取失敗時退回的前端寫死頁面；沒有備援傳 null */
  fallback: RouteLocationRaw | null
}>()

const router = useRouter()
const { pendingType, navigateToGuide } = useGuideNavigation()

/** 不依賴 RouterLink 的 custom slot，直接用 router 解析備援路徑當 href（新分頁、複製連結都會走備援） */
const href = computed<string>(() => router.resolve(props.fallback ?? { name: 'Guide' }).href)

/** 左鍵點擊才查導覽文章再轉跳；帶修飾鍵（新分頁等）交給瀏覽器走 href 備援 */
const handleClick = (event: MouseEvent): void => {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  void navigateToGuide(props.type, props.fallback)
}
</script>

<template>
  <a
    :href="href"
    :aria-busy="pendingType === type"
    :class="{ 'opacity-70 cursor-progress': pendingType === type }"
    @click="handleClick"
  >
    <slot />
  </a>
</template>
