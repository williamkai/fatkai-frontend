<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'
import type { ProductImageRead } from '../types'

const props = defineProps<{ images: ProductImageRead[]; productName: string }>()
const selectedIndex = ref(0)
const selectedImage = computed<ProductImageRead | null>(
  () => props.images[selectedIndex.value] ?? props.images[0] ?? null,
)
watch(
  () => props.images,
  (): void => {
    selectedIndex.value = 0
  },
)
</script>

<template>
  <section :aria-label="`${productName} 的商品圖片`" class="space-y-3">
    <div class="aspect-square overflow-hidden rounded-2xl bg-gray-50 dark:bg-zinc-800">
      <img
        v-if="selectedImage"
        :src="resolveApiUrl(selectedImage.url)"
        :alt="`${productName} 的商品圖片 ${selectedIndex + 1}`"
        class="h-full w-full object-contain"
      />
      <div v-else class="flex h-full items-center justify-center text-gray-400 dark:text-gray-500">
        暫無商品圖片
      </div>
    </div>
    <ul v-if="images.length > 1" class="flex flex-wrap gap-3">
      <li v-for="(image, index) in images" :key="image.file_id">
        <button
          type="button"
          :aria-label="`查看 ${productName} 的第 ${index + 1} 張圖片`"
          :aria-pressed="selectedIndex === index"
          class="h-20 w-20 overflow-hidden rounded-xl border-2 focus-visible:outline-2 focus-visible:outline-indigo-500"
          :class="
            selectedIndex === index ? 'border-indigo-500' : 'border-gray-200 dark:border-zinc-700'
          "
          @click="selectedIndex = index"
        >
          <img
            :src="resolveApiUrl(image.url)"
            :alt="`${productName} 的縮圖 ${index + 1}`"
            loading="lazy"
            class="h-full w-full object-cover"
          />
        </button>
      </li>
    </ul>
  </section>
</template>
