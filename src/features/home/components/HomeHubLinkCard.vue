<script setup lang="ts">
import NavLink from '@/components/Layout/NavLink.vue'
import { FALLBACK_NAV_ICON } from '@/config/navigation/menuConfig'
import type { MenuLeafItem } from '@/config/navigation/types'

defineProps<{ item: MenuLeafItem }>()
</script>

<template>
  <NavLink
    :to="item.path"
    :guide-type="item.guideType"
    class="flex flex-col gap-3 rounded-3xl bg-linear-to-br from-indigo-50 to-white p-5 shadow-sm ring-1 ring-black/[0.04] transition-transform hover:-translate-y-0.5 dark:from-indigo-950/40 dark:to-zinc-900 dark:ring-white/[0.06]"
  >
    <img
      :src="item.icon ?? FALLBACK_NAV_ICON"
      alt=""
      class="h-8 w-8 text-indigo-600 dark:text-indigo-400"
    />
    <div>
      <p class="text-base font-extrabold text-gray-900 dark:text-white">{{ item.name }}</p>
      <p v-if="item.subtitle" class="mt-0.5 text-xs text-gray-500 dark:text-gray-400">
        {{ item.subtitle }}
      </p>
    </div>
  </NavLink>
</template>
