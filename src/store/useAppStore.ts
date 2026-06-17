import { create } from 'zustand'
import type { AppState, Annotation, SearchResult, ViewMode, AnnotationType } from '@/types'
import { DEFAULT_COLORS } from '@/utils'

interface AppStore extends AppState {
  setDarkMode: (darkMode: boolean) => void
  toggleDarkMode: () => void
  setViewMode: (mode: ViewMode) => void
  setZoom: (zoom: number) => void
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  setFitMode: (mode: 'width' | 'height' | 'actual' | null) => void
  setCurrentPage: (page: number) => void
  goToNextPage: () => void
  goToPrevPage: () => void
  goToFirstPage: () => void
  goToLastPage: () => void
  setTotalPages: (total: number) => void
  setIsLoading: (loading: boolean) => void
  setActiveTool: (tool: AnnotationType | 'select' | 'pan') => void
  setActiveColor: (color: string) => void
  setActiveLineWidth: (width: number) => void
  setShowSidebar: (show: boolean) => void
  toggleSidebar: () => void
  setSidebarTab: (tab: 'thumbnails' | 'outline' | 'annotations' | 'bookmarks') => void
  setSearchQuery: (query: string) => void
  setSearchResults: (results: SearchResult[]) => void
  setCurrentSearchIndex: (index: number) => void
  nextSearchResult: () => void
  prevSearchResult: () => void
  clearSearch: () => void
  setSelectedAnnotationId: (id: string | null) => void
  reset: () => void
}

const defaultState: AppState = {
  darkMode: false,
  viewMode: 'continuous',
  zoom: 1,
  fitMode: 'width',
  currentPage: 0,
  totalPages: 0,
  isLoading: false,
  activeTool: 'select',
  activeColor: DEFAULT_COLORS[0],
  activeLineWidth: 2,
  showSidebar: true,
  sidebarTab: 'thumbnails',
  searchQuery: '',
  searchResults: [],
  currentSearchIndex: -1,
  selectedAnnotationId: null,
}

export const useAppStore = create<AppStore>((set, get) => ({
  ...defaultState,

  setDarkMode: (darkMode: boolean) => {
    set({ darkMode })
    if (darkMode) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    localStorage.setItem('darkMode', String(darkMode))
  },

  toggleDarkMode: () => {
    const { darkMode } = get()
    get().setDarkMode(!darkMode)
  },

  setViewMode: (viewMode: ViewMode) => set({ viewMode }),

  setZoom: (zoom: number) => set({ zoom: Math.max(0.25, Math.min(4, zoom)), fitMode: null }),

  zoomIn: () => {
    const { zoom } = get()
    const steps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]
    const nextStep = steps.find((s) => s > zoom) || 4
    get().setZoom(nextStep)
  },

  zoomOut: () => {
    const { zoom } = get()
    const steps = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4]
    const prevStep = [...steps].reverse().find((s) => s < zoom) || 0.25
    get().setZoom(prevStep)
  },

  resetZoom: () => set({ zoom: 1, fitMode: null }),

  setFitMode: (fitMode) => set({ fitMode }),

  setCurrentPage: (currentPage: number) => {
    const { totalPages } = get()
    set({ currentPage: Math.max(0, Math.min(totalPages - 1, currentPage)) })
  },

  goToNextPage: () => {
    const { currentPage, totalPages } = get()
    if (currentPage < totalPages - 1) {
      set({ currentPage: currentPage + 1 })
    }
  },

  goToPrevPage: () => {
    const { currentPage } = get()
    if (currentPage > 0) {
      set({ currentPage: currentPage - 1 })
    }
  },

  goToFirstPage: () => set({ currentPage: 0 }),

  goToLastPage: () => {
    const { totalPages } = get()
    set({ currentPage: totalPages - 1 })
  },

  setTotalPages: (totalPages: number) => set({ totalPages }),

  setIsLoading: (isLoading: boolean) => set({ isLoading }),

  setActiveTool: (activeTool) => set({ activeTool }),

  setActiveColor: (activeColor) => set({ activeColor }),

  setActiveLineWidth: (activeLineWidth) => set({ activeLineWidth }),

  setShowSidebar: (showSidebar) => set({ showSidebar }),

  toggleSidebar: () => {
    const { showSidebar } = get()
    set({ showSidebar: !showSidebar })
  },

  setSidebarTab: (sidebarTab) => set({ sidebarTab, showSidebar: true }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),

  setSearchResults: (searchResults) => {
    set({ searchResults, currentSearchIndex: searchResults.length > 0 ? 0 : -1 })
  },

  setCurrentSearchIndex: (currentSearchIndex) => set({ currentSearchIndex }),

  nextSearchResult: () => {
    const { searchResults, currentSearchIndex } = get()
    if (searchResults.length === 0) return
    const nextIndex = (currentSearchIndex + 1) % searchResults.length
    set({ currentSearchIndex: nextIndex })
  },

  prevSearchResult: () => {
    const { searchResults, currentSearchIndex } = get()
    if (searchResults.length === 0) return
    const prevIndex =
      currentSearchIndex <= 0 ? searchResults.length - 1 : currentSearchIndex - 1
    set({ currentSearchIndex: prevIndex })
  },

  clearSearch: () => {
    set({ searchQuery: '', searchResults: [], currentSearchIndex: -1 })
  },

  setSelectedAnnotationId: (selectedAnnotationId) => set({ selectedAnnotationId }),

  reset: () => {
    set(defaultState)
    const savedDarkMode = localStorage.getItem('darkMode')
    if (savedDarkMode === 'true') {
      get().setDarkMode(true)
    }
  },
}))

export const initAppStore = (): void => {
  const savedDarkMode = localStorage.getItem('darkMode')
  if (savedDarkMode === 'true') {
    useAppStore.getState().setDarkMode(true)
  }
}
