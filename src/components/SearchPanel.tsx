import React, { useState, useCallback, useEffect } from 'react'
import { Search, X, ChevronUp, ChevronDown, Loader2 } from 'lucide-react'
import { useAppStore } from '@/store'
import { pdfDocument } from '@/core/pdf'
import type { SearchResult } from '@/types'

interface SearchPanelProps {
  onClose: () => void
}

export const SearchPanel: React.FC<SearchPanelProps> = ({ onClose }) => {
  const {
    searchQuery,
    searchResults,
    currentSearchIndex,
    totalPages,
    setSearchQuery,
    setSearchResults,
    setCurrentSearchIndex,
    nextSearchResult,
    prevSearchResult,
    clearSearch,
  } = useAppStore()

  const [localQuery, setLocalQuery] = useState(searchQuery)
  const [isSearching, setIsSearching] = useState(false)

  useEffect(() => {
    setLocalQuery(searchQuery)
  }, [searchQuery])

  const handleSearch = useCallback(async () => {
    const query = localQuery.trim()
    if (!query || totalPages === 0) {
      setSearchResults([])
      return
    }

    setIsSearching(true)
    setSearchQuery(query)

    try {
      const allResults: SearchResult[] = []
      for (let pageIndex = 0; pageIndex < totalPages; pageIndex++) {
        const positions = await pdfDocument.findTextPositions(pageIndex, query)
        if (positions.length > 0) {
          allResults.push({
            pageIndex,
            count: positions.length,
            matches: positions.map((p) => ({
              rect: p.rects[0],
              text: query,
              startIndex: p.startIndex,
            })),
          })
        }
      }
      setSearchResults(allResults)
    } catch (error) {
      console.error('搜索失败:', error)
      setSearchResults([])
    } finally {
      setIsSearching(false)
    }
  }, [localQuery, totalPages, setSearchQuery, setSearchResults])

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      handleSearch()
    }, 300)

    return () => clearTimeout(debounceTimer)
  }, [localQuery])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      if (e.shiftKey) {
        prevSearchResult()
      } else {
        nextSearchResult()
      }
    } else if (e.key === 'Escape') {
      onClose()
    }
  }

  const totalMatches = searchResults.reduce((sum, r) => sum + r.count, 0)

  return (
    <div className="absolute top-16 right-4 z-50 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 w-96 overflow-hidden animate-fadeIn">
      <div className="flex items-center gap-2 p-3 border-b border-gray-200 dark:border-gray-700">
        <Search size={18} className="text-gray-400" />
        <input
          type="text"
          value={localQuery}
          onChange={(e) => setLocalQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="搜索文档内容..."
          className="flex-1 bg-transparent outline-none text-sm dark:text-white placeholder-gray-400"
          autoFocus
        />
        {isSearching && <Loader2 size={18} className="animate-spin text-gray-400" />}
        {localQuery && !isSearching && (
          <button
            onClick={() => {
              setLocalQuery('')
              clearSearch()
            }}
            className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
          >
            <X size={16} className="text-gray-400" />
          </button>
        )}
        <button
          onClick={onClose}
          className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
        >
          <X size={18} className="text-gray-400" />
        </button>
      </div>

      {searchResults.length > 0 && (
        <div className="flex items-center justify-between px-3 py-2 bg-gray-50 dark:bg-gray-700/50">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            找到 {totalMatches} 个匹配项，共 {searchResults.length} 页
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={prevSearchResult}
              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded"
              title="上一个"
            >
              <ChevronUp size={16} className="text-gray-600 dark:text-gray-300" />
            </button>
            <span className="text-xs text-gray-600 dark:text-gray-300 min-w-[60px] text-center">
              {currentSearchIndex + 1} / {totalMatches}
            </span>
            <button
              onClick={nextSearchResult}
              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded"
              title="下一个"
            >
              <ChevronDown size={16} className="text-gray-600 dark:text-gray-300" />
            </button>
          </div>
        </div>
      )}

      {searchResults.length > 0 && (
        <div className="max-h-80 overflow-y-auto">
          {searchResults.map((result, resultIndex) => (
            <div
              key={result.pageIndex}
              className="px-3 py-2 border-b border-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/30 cursor-pointer"
              onClick={() => {
                let matchCount = 0
                for (let i = 0; i < resultIndex; i++) {
                  matchCount += searchResults[i].count
                }
                setCurrentSearchIndex(matchCount)
              }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                  第 {result.pageIndex + 1} 页
                </span>
                <span className="text-xs text-gray-400">{result.count} 个匹配</span>
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
                {result.matches[0].text}
              </div>
            </div>
          ))}
        </div>
      )}

      {localQuery && !isSearching && searchResults.length === 0 && (
        <div className="px-3 py-8 text-center text-gray-500 dark:text-gray-400 text-sm">
          未找到匹配项
        </div>
      )}
    </div>
  )
}

export default SearchPanel
