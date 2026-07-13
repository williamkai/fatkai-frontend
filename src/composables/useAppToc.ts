/**
 * 筆記／文件型頁面的目錄（TOC）：由標題 DOM 建立錨點、捲動與目前章節高亮。
 */
import type { ComputedRef, Ref } from 'vue'

export interface BaseTocItem {
  level: number
  text: string
  path?: string
  hash?: string
}

export interface TocNode extends BaseTocItem {
  id: number
  hasChildren: boolean
  parentId: number | null
}

export interface UseAppTocReturn {
  processedToc: ComputedRef<TocNode[]>
  collapsedNodes: Ref<Set<number>>
  activeIndex: Ref<number>
  isAllExpanded: ComputedRef<boolean>
  toggleCollapse: (id: number) => void
  toggleAllCollapse: () => void
  isVisible: (nodeId: number) => boolean
}

export function useAppToc(
  getToc: () => BaseTocItem[],
  options: { selector?: string; offsetTop?: number } = {},
): UseAppTocReturn {
  const {
    selector = '.vditor-reset h1, .vditor-reset h2, .vditor-reset h3, .vditor-reset h4, .vditor-reset h5, .vditor-reset h6',
    offsetTop = 150,
  } = options

  const collapsedNodes = ref<Set<number>>(new Set())
  const activeIndex = ref<number>(-1)

  const processedToc = computed<TocNode[]>(() => {
    return getToc().map((item, index, arr) => {
      const nextItem = arr[index + 1]
      const hasChildren = nextItem ? nextItem.level > item.level : false

      let parentId: number | null = null
      for (let j = index - 1; j >= 0; j--) {
        const prevItem = arr[j]
        if (prevItem && prevItem.level < item.level) {
          parentId = j
          break
        }
      }
      return { ...item, id: index, hasChildren, parentId }
    })
  })

  const toggleCollapse = (id: number) => {
    const newSet = new Set(collapsedNodes.value)
    if (newSet.has(id)) newSet.delete(id)
    else newSet.add(id)
    collapsedNodes.value = newSet
  }

  const isVisible = (nodeId: number) => {
    let current: TocNode | undefined = processedToc.value[nodeId]
    while (current && current.parentId !== null) {
      if (collapsedNodes.value.has(current.parentId)) return false
      current = processedToc.value[current.parentId]
    }
    return true
  }

  const isAllExpanded = computed(() => collapsedNodes.value.size === 0)

  const toggleAllCollapse = () => {
    if (isAllExpanded.value) {
      const newSet = new Set<number>()
      processedToc.value.forEach((node) => {
        if (node.hasChildren) newSet.add(node.id)
      })
      collapsedNodes.value = newSet
    } else {
      collapsedNodes.value = new Set()
    }
  }

  const autoUpdateCollapse = (currentIndex: number) => {
    const activeNode = processedToc.value[currentIndex]
    if (!activeNode) return

    // 須包含「目前節點本身」，否則捲到第一個 h1（parentId 為 null）時 activePath 為空，會誤收合整棵子樹
    const activePath = new Set<number>()
    let current: TocNode | undefined = activeNode
    while (current) {
      activePath.add(current.id)
      if (current.parentId === null) break
      current = processedToc.value[current.parentId]
    }

    const newSet = new Set<number>()
    processedToc.value.forEach((node) => {
      if (node.hasChildren) {
        if (!activePath.has(node.id)) newSet.add(node.id)
      }
    })
    collapsedNodes.value = newSet
  }

  const handleScroll = () => {
    const headers = Array.from(document.querySelectorAll(selector))
    if (!headers.length) return

    let currentIndex = -1
    for (let i = 0; i < headers.length; i++) {
      const targetHeader = headers[i]
      if (!targetHeader) continue

      const rect = targetHeader.getBoundingClientRect()
      if (rect.top <= offsetTop) currentIndex = i
      else break
    }

    if (currentIndex === -1 && headers.length > 0) currentIndex = 0

    if (currentIndex !== -1 && currentIndex !== activeIndex.value) {
      activeIndex.value = currentIndex
      autoUpdateCollapse(currentIndex)
    }
  }

  let ticking = false
  let initTimer: ReturnType<typeof setTimeout> | null = null

  const onScroll = () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        handleScroll()
        ticking = false
      })
      ticking = true
    }
  }

  onMounted(() => {
    window.addEventListener('scroll', onScroll, { passive: true })
    initTimer = setTimeout(handleScroll, 500)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('scroll', onScroll)
    if (initTimer) clearTimeout(initTimer)
  })

  watch(activeIndex, async (newIndex) => {
    if (newIndex === -1) return

    const activeNode = processedToc.value[newIndex]
    if (activeNode) {
      let current: TocNode | undefined = activeNode
      const newSet = new Set(collapsedNodes.value)

      while (current && current.parentId !== null) {
        newSet.delete(current.parentId)
        current = processedToc.value[current.parentId]
      }
      collapsedNodes.value = newSet
    }

    await nextTick()

    const activeElements = document.querySelectorAll('.active-toc-item')
    activeElements.forEach((el) => {
      const container = el.closest('.custom-scrollbar') as HTMLElement
      if (container) {
        const targetTop = (el as HTMLElement).offsetTop - container.clientHeight / 2 + 20
        container.scrollTo({
          top: Math.max(0, targetTop),
          behavior: 'smooth',
        })
      }
    })
  })

  return {
    processedToc,
    collapsedNodes,
    activeIndex,
    isAllExpanded,
    toggleCollapse,
    toggleAllCollapse,
    isVisible,
  }
}
