<script setup lang="ts">
/**
 * 功能入口（/hub）：Bento 卡片作為功能總覽，取代原本掛在「/」的 HomeHub。
 * 「/」（首頁）固定顯示品牌歡迎內容，功能導覽收斂在這裡，避免兩者混在同一個路由。
 */
import HomeHub from '../components/HomeHub.vue'
</script>

<template>
  <HomeHub />
</template>
