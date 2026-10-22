<script setup lang="ts">
/**
 * 全站頁尾：版權、站內導覽與聯絡方式（MainLayout 使用；AuthLayout 刻意不放）。
 */
import { todayTpeYmd } from '@/core/utils/date'
import { GITHUB_MARK_IMAGE_SRC, SITE_CONTACT, SITE_SEO } from '@/config/site'

const CURRENT_YEAR = todayTpeYmd().slice(0, 4)
</script>

<template>
  <footer
    class="border-t border-gray-200 py-6 pb-24 text-sm text-gray-500 lg:pb-6 dark:border-zinc-800 dark:text-gray-400"
  >
    <div
      class="container mx-auto flex flex-col items-center justify-center gap-3 px-6 sm:flex-row sm:flex-wrap sm:gap-x-4 sm:gap-y-1"
    >
      <span>&copy; {{ CURRENT_YEAR }} {{ SITE_SEO.siteName }}. All rights reserved.</span>
      <span class="hidden text-gray-300 dark:text-zinc-600 sm:inline" aria-hidden="true">|</span>
      <nav class="flex items-center gap-x-5" aria-label="頁尾導覽">
        <RouterLink
          to="/about"
          class="text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
        >
          關於
        </RouterLink>
      </nav>
      <!-- 聯絡方式：GitHub、Email 屬於 contact info，跟上面站內導覽的 nav 分開，用 address 標示 -->
      <address class="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 not-italic">
        <!-- GitHub：淺色襯底避免深色主題下 PNG 與頁底灰黑融在一起；圖在框內 object-contain 撐滿 -->
        <a
          :href="SITE_CONTACT.githubUrl"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white p-1 ring-1 ring-black/[0.08] transition-transform hover:scale-105 hover:opacity-95 active:scale-95 dark:bg-zinc-100 dark:ring-white/15"
          aria-label="前往 GitHub（williamkai）"
          title="GitHub"
        >
          <img
            :src="GITHUB_MARK_IMAGE_SRC"
            alt=""
            class="h-full w-full max-h-[1.75rem] max-w-[1.75rem] object-contain sm:max-h-[1.85rem] sm:max-w-[1.85rem]"
            width="28"
            height="28"
            decoding="async"
          />
        </a>
        <span
          class="inline-flex max-w-[min(100%,18rem)] items-center gap-2 text-gray-500 dark:text-gray-400"
        >
          <el-icon class="shrink-0 text-base text-gray-400 dark:text-zinc-400" aria-hidden="true">
            <i-ep-message />
          </el-icon>
          <span class="select-all text-left text-xs sm:text-sm">{{ SITE_CONTACT.email }}</span>
        </span>
      </address>
    </div>
  </footer>
</template>
