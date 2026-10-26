<script setup lang="ts">
import GuideLink from '@/features/home/components/GuideLink.vue'
import type { NoteGuideType } from '@/features/note/types'

defineProps<{
  to: string
  /** 有值時改走 GuideLink：先查後端導覽文章，沒有文章或讀取失敗才退回 to */
  guideType?: NoteGuideType
  activeClass?: string
}>()
</script>

<template>
  <GuideLink v-if="guideType" :type="guideType" :fallback="to"><slot /></GuideLink>
  <RouterLink v-else :to="to" :active-class="activeClass"><slot /></RouterLink>
</template>
