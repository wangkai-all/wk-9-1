import React, { useState, useEffect } from 'react'
import {
  FileText,
  List,
  MessageSquare,
  Bookmark,
  BookmarkPlus,
  ChevronRight,
  ChevronDown,
  Trash2,
  Edit3,
  X,
  Plus,
  Minus,
} from 'lucide-react'
import { useAppStore } from '@/store'
import { pdfDocument } from '@/core/pdf'
import { annotationModel } from '@/core/annotation'
import { bookmarkModel } from '@/core/bookmark'
import type { Annotation, AnnotationType, OutlineItem, Bookmark as BookmarkType } from '@/types'
import { formatDate } from '@/utils'

interface SidebarProps {
  currentPage: number
  onGoToPage: (pageIndex: number) => void
  onGoToDestination: (dest: any[]) => void
  onAnnotationClick: (annotation: Annotation) => void
  onAnnotationDelete: (annotationId: string) => void
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentPage,
  onGoToPage,
  onGoToDestination,
  onAnnotationClick,
  onAnnotationDelete,
}) => {
  const {
    showSidebar,
    sidebarTab,
    setSidebarTab,
    setCurrentPage,
    selectedAnnotationId,
    setSelectedAnnotationId,
    darkMode,
  } = useAppStore()

  const [thumbnails, setThumbnails] = useState<Map<number, string>>(new Map())
  const [outline, setOutline] = useState<OutlineItem[]>([])
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [bookmarks, setBookmarks] = useState<BookmarkType[]>([])
  const [expandedOutline, setExpandedOutline] = useState<Set<string>>(new Set())
  const [editingAnnotationId, setEditingAnnotationId] = useState<string | null>(null)
  const [editComment, setEditComment] = useState('')
  const [filterType, setFilterType] = useState<AnnotationType | 'all'>('all')
  const [filterPage, setFilterPage] = useState<number | 'all'>('all')

  useEffect(() => {
    const loadThumbnails = async () => {
      const state = pdfDocument.getState()
      const newThumbnails = new Map<number, string>()
      for (let i = 0; i < state.pageCount; i++) {
        try {
          const thumb = await pdfDocument.generateThumbnail(i, 150)
          newThumbnails.set(i, thumb)
        } catch {
          // ignore
        }
      }
      setThumbnails(newThumbnails)
    }

    loadThumbnails()
  }, [])

  useEffect(() => {
    const state = pdfDocument.getState()
    setOutline(state.outline)
  }, [])

  useEffect(() => {
    const loadAnnotations = () => {
      let filtered = annotationModel.getAll()
      if (filterType !== 'all') {
        filtered = filtered.filter((a) => a.type === filterType)
      }
      if (filterPage !== 'all') {
        filtered = filtered.filter((a) => a.pageIndex === filterPage)
      }
      setAnnotations(filtered)
    }

    const unsubscribe = annotationModel.subscribe(loadAnnotations)
    loadAnnotations()
    return unsubscribe
  }, [filterType, filterPage])

  useEffect(() => {
    const loadBookmarks = () => {
      setBookmarks(bookmarkModel.getAll())
    }

    const unsubscribe = bookmarkModel.subscribe(loadBookmarks)
    loadBookmarks()
    return unsubscribe
  }, [])

  const toggleOutline = (title: string) => {
    const newExpanded = new Set(expandedOutline)
    if (newExpanded.has(title)) {
      newExpanded.delete(title)
    } else {
      newExpanded.add(title)
    }
    setExpandedOutline(newExpanded)
  }

  const renderOutlineItem = (item: OutlineItem, depth: number = 0) => {
    const hasChildren = item.children && item.children.length > 0
    const isExpanded = expandedOutline.has(item.title)

    return (
      <div key={item.title}>
        <div
          className="flex items-center gap-1 px-2 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer rounded text-sm truncate"
          style={{ paddingLeft: `${depth * 16 + 8}px` }}
          onClick={() => onGoToPage(item.pageIndex)}
        >
          {hasChildren && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                toggleOutline(item.title)
              }}
              className="p-0.5 hover:bg-gray-200 dark:hover:bg-gray-600 rounded"
            >
              {isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          )}
          {!hasChildren && <span className="w-5" />}
          <span className="truncate">{item.title}</span>
        </div>
        {hasChildren && isExpanded && (
          <div>
            {item.children!.map((child) => renderOutlineItem(child, depth + 1))}
          </div>
        )}
      </div>
    )
  }

  const handleAnnotationEdit = (annotation: Annotation) => {
    setEditingAnnotationId(annotation.id)
    setEditComment(annotation.comment || '')
  }

  const handleAnnotationSave = (id: string) => {
    annotationModel.update(id, { comment: editComment, updatedAt: Date.now() })
    setEditingAnnotationId(null)
    setEditComment('')
  }

  const getAnnotationIcon = (type: AnnotationType) => {
    const icons: Record<AnnotationType, string> = {
      highlight: '🟡',
      underline: '📏',
      strikeout: '🗑️',
      'text-selection': '📝',
      note: '📌',
      textbox: '📄',
      stamp: '🔖',
      drawing: '✏️',
      shape: '⬜',
    }
    return icons[type] || '📌'
  }

  const getAnnotationTypeName = (type: AnnotationType | 'all') => {
    if (type === 'all') return '全部类型'
    const names: Record<AnnotationType, string> = {
      highlight: '高亮',
      underline: '下划线',
      strikeout: '删除线',
      'text-selection': '文本选择',
      note: '便签',
      textbox: '文本框',
      stamp: '图章',
      drawing: '手绘',
      shape: '形状',
    }
    return names[type] || type
  }

  const handleAddBookmark = () => {
    const existing = bookmarks.find((b) => b.pageIndex === currentPage)
    if (existing) {
      bookmarkModel.delete(existing.id)
    } else {
      bookmarkModel.add(currentPage, `第 ${currentPage + 1} 页书签`)
    }
  }

  const handleDeleteBookmark = (id: string) => {
    bookmarkModel.delete(id)
  }

  const handleBookmarkClick = (pageIndex: number) => {
    onGoToPage(pageIndex)
  }

  if (!showSidebar) return null

  const tabs = [
    { id: 'thumbnails' as const, icon: FileText, label: '缩略图' },
    { id: 'outline' as const, icon: List, label: '大纲' },
    { id: 'annotations' as const, icon: MessageSquare, label: '批注' },
    { id: 'bookmarks' as const, icon: Bookmark, label: '书签' },
  ]

  const annotationTypes: (AnnotationType | 'all')[] = [
    'all',
    'highlight',
    'underline',
    'strikeout',
    'note',
    'textbox',
    'stamp',
    'drawing',
    'shape',
  ]

  return (
    <div className="w-72 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col h-full">
      <div className="flex border-b border-gray-200 dark:border-gray-700">
        {tabs.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            onClick={() => setSidebarTab(id)}
            className={`flex-1 p-2 text-center hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
              sidebarTab === id
                ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border-b-2 border-blue-500'
                : ''
            }`}
            title={label}
          >
            <Icon size={18} className="mx-auto" />
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-2">
        {sidebarTab === 'thumbnails' && (
          <div className="space-y-2">
            {Array.from(thumbnails.entries()).map(([index, thumb]) => (
              <div
                key={index}
                onClick={() => onGoToPage(index)}
                className={`thumbnail-item p-1 rounded ${
                  currentPage === index ? 'active' : ''
                }`}
              >
                <img
                  src={thumb}
                  alt={`第 ${index + 1} 页`}
                  className="w-full rounded border border-gray-300 dark:border-gray-600"
                />
                <div className="text-xs text-center text-gray-500 dark:text-gray-400 mt-1">
                  第 {index + 1} 页
                </div>
              </div>
            ))}
          </div>
        )}

        {sidebarTab === 'outline' && (
          <div className="space-y-1">
            {outline.length === 0 ? (
              <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                暂无大纲
              </div>
            ) : (
              outline.map((item) => renderOutlineItem(item))
            )}
          </div>
        )}

        {sidebarTab === 'annotations' && (
          <div className="space-y-2">
            <div className="flex gap-2 mb-2">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value as AnnotationType | 'all')}
                className="flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value="all">全部类型</option>
                {annotationTypes.slice(1).map((type) => (
                  <option key={type} value={type}>
                    {getAnnotationTypeName(type)}
                  </option>
                ))}
              </select>
              <select
                value={filterPage}
                onChange={(e) =>
                  setFilterPage(e.target.value === 'all' ? 'all' : Number(e.target.value))
                }
                className="flex-1 px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
              >
                <option value="all">全部页面</option>
                {Array.from(
                  { length: pdfDocument.getState().pageCount },
                  (_, i) => i
                ).map((i) => (
                  <option key={i} value={i}>
                    第 {i + 1} 页
                  </option>
                ))}
              </select>
            </div>

            {annotations.length === 0 ? (
              <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                暂无批注
              </div>
            ) : (
              <div className="space-y-2">
                {annotations.map((annotation) => (
                  <div
                    key={annotation.id}
                    className={`annotation-list-item ${
                      selectedAnnotationId === annotation.id ? 'selected' : ''
                    }`}
                    onClick={() => onAnnotationClick(annotation)}
                  >
                    <div className="flex items-start gap-2">
                      <span className="text-lg">{getAnnotationIcon(annotation.type)}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-sm truncate">
                            {getAnnotationTypeName(annotation.type)} · 第{' '}
                            {annotation.pageIndex + 1} 页
                          </span>
                          <div className="flex gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleAnnotationEdit(annotation)
                              }}
                              className="p-1 hover:bg-gray-200 dark:hover:bg-gray-600 rounded"
                            >
                              <Edit3 size={14} />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                onAnnotationDelete(annotation.id)
                              }}
                              className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 rounded"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        {'text' in annotation && annotation.text && (
                          <div className="text-xs text-gray-600 dark:text-gray-300 truncate">
                            &quot;{annotation.text.slice(0, 50)}
                            {annotation.text.length > 50 ? '...' : ''}&quot;
                          </div>
                        )}
                        {'content' in annotation && annotation.content && (
                          <div className="text-xs text-gray-600 dark:text-gray-300 truncate">
                            {annotation.content}
                          </div>
                        )}
                        {'label' in annotation && annotation.label && (
                          <div className="text-xs text-gray-600 dark:text-gray-300">
                            {annotation.label}
                          </div>
                        )}
                        {annotation.comment && (
                          <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                            💬 {annotation.comment}
                          </div>
                        )}
                        <div className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                          {formatDate(annotation.createdAt)}
                        </div>
                        {editingAnnotationId === annotation.id && (
                          <div className="mt-2 space-y-2">
                            <textarea
                              value={editComment}
                              onChange={(e) => setEditComment(e.target.value)}
                              placeholder="添加评论..."
                              className="w-full px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700"
                              rows={2}
                            />
                            <div className="flex gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleAnnotationSave(annotation.id)
                                }}
                                className="px-2 py-1 text-xs bg-blue-500 text-white rounded hover:bg-blue-600"
                              >
                                保存
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setEditingAnnotationId(null)
                                }}
                                className="px-2 py-1 text-xs bg-gray-200 dark:bg-gray-600 rounded"
                              >
                                取消
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {sidebarTab === 'bookmarks' && (
          <div className="space-y-2">
            <button
              onClick={handleAddBookmark}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 text-sm"
            >
              <BookmarkPlus size={16} />
              添加当前页书签
            </button>

            {bookmarks.length === 0 ? (
              <div className="text-center text-gray-500 dark:text-gray-400 py-8">
                暂无书签
              </div>
            ) : (
              <div className="space-y-2">
                {bookmarks.map((bookmark) => (
                  <div
                    key={bookmark.id}
                    className="annotation-list-item"
                    onClick={() => handleBookmarkClick(bookmark.pageIndex)}
                  >
                    <div className="flex items-center gap-2">
                      <Bookmark size={16} className="text-yellow-500" />
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">
                          {bookmark.label}
                        </div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">
                          第 {bookmark.pageIndex + 1} 页
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteBookmark(bookmark.id)
                        }}
                        className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 text-red-500 rounded"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default Sidebar
