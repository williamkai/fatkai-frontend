<script setup lang="ts">
import { RouterLink } from 'vue-router'
import logoImg from '@/assets/logo.png' // 確認你的路徑

// 樣式變數直接寫這，因為只有這裡用
const brandColor = 'text-blue-600 dark:text-blue-400'
</script>

<template>
  <RouterLink to="/" class="flex items-center gap-2 group">
    <img
      :src="logoImg"
      alt="Logo"
      class="w-10 h-10 object-contain rounded-full transition-transform group-hover:scale-110"
    />
    <span :class="['text-lg font-black tracking-tighter hidden sm:block', brandColor]">
      KAI<span class="text-slate-400 font-light">.</span>STUDIO
    </span>
  </RouterLink>
</template>
