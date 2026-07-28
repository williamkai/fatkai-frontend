import type { ComputedRef, Ref } from 'vue'
import type { RouteLocationNormalizedLoaded } from 'vue-router'

import type { TocNode, UseAppTocReturn } from '@/composables/useAppToc'
import { getGuideScrollToc } from '../data/guideModules'

export interface UseGuidePageFlowReturn {
  route: RouteLocationNormalizedLoaded
  isMenuOpen: Ref<boolean>
  processedToc: UseAppTocReturn['processedToc']
  collapsedNodes: UseAppTocReturn['collapsedNodes']
  activeIndex: UseAppTocReturn['activeIndex']
  isAllExpanded: ComputedRef<boolean>
  toggleCollapse: UseAppTocReturn['toggleCollapse']
  toggleAllCollapse: UseAppTocReturn['toggleAllCollapse']
  isVisible: UseAppTocReturn['isVisible']
  handleJump: (item: TocNode) => Promise<void>
  scrollToTop: () => void
  scrollToBottom: () => void
  goHome: () => void
}

function findHashTarget(hash: string): HTMLElement | null {
  if (!hash.startsWith('#') || hash.length <= 1) return null
  try {
    return document.getElementById(decodeURIComponent(hash.slice(1)))
  } catch (error: unknown) {
    console.warn('[guide] 無法解析頁面錨點', hash, error)
    return null
  }
}

export function useGuidePageFlow(): UseGuidePageFlowReturn {
  const router = useRouter()
  const route = useRoute()
  const isMenuOpen = ref(false)

  /** 進入指南版面時捲動位置（首次掛載或從站內他頁進入） */
  const scrollGuideEntry = async (): Promise<void> => {
    await nextTick()
    if (route.hash) {
      const el = findHashTarget(route.hash)
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
        history.replaceState(null, '', route.hash)
        return
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }

  const {
    processedToc,
    collapsedNodes,
    activeIndex,
    isAllExpanded,
    toggleCollapse,
    toggleAllCollapse,
    isVisible,
  } = useAppToc(() => getGuideScrollToc(route.path), {
    selector: 'main h1, main h2, main h3',
    offsetTop: 150,
  })

  onMounted(() => {
    void scrollGuideEntry()
  })

  // 換篇別（path 變更）：捲回頂端；若有 hash 則捲到錨點
  watch(
    () => route.path,
    async () => {
      activeIndex.value = -1
      await scrollGuideEntry()
      requestAnimationFrame(() => {
        window.dispatchEvent(new Event('scroll'))
      })
    },
  )

  const handleJump = async (item: TocNode): Promise<void> => {
    if (!item.path) return

    if (route.path !== item.path) {
      await router.push({ path: item.path, hash: item.hash })
    } else if (item.hash) {
      const target = findHashTarget(item.hash)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
        history.replaceState(null, '', item.hash)
      }
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const scrollToTop = (): void => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const scrollToBottom = (): void => {
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' })
  }

  const goHome = (): void => {
    void router.push('/')
  }

  return {
    route,
    isMenuOpen,
    processedToc,
    collapsedNodes,
    activeIndex,
    isAllExpanded,
    toggleCollapse,
    toggleAllCollapse,
    isVisible,
    handleJump,
    scrollToTop,
    scrollToBottom,
    goHome,
  }
}
