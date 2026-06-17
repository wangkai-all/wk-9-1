import React, { useState, useEffect, useCallback, useRef } from 'react'
import { Search } from 'lucide-react'
import Toolbar from './components/Toolbar'
import { Sidebar } from './components/Sidebar'
import { PDFViewer } from './components/PDFViewer'
import { SearchPanel } from './components/SearchPanel'
import { useAppStore, idbStore } from './store'
import { pdfDocument } from './core/pdf'
import { annotationModel } from './core/annotation'
import { bookmarkModel } from './core/bookmark'
import { formModel } from './core/form'
import { initAppStore } from './store/useAppStore'
import type { Annotation } from './types'

const App: React.FC = () => {
  const {
    showSidebar,
    currentPage,
    totalPages,
    setCurrentPage,
    setTotalPages,
    setIsLoading,
    setSelectedAnnotationId,
  } = useAppStore()

  const [showSearch, setShowSearch] = useState(false)
  const [editingAnnotation, setEditingAnnotation] = useState<Annotation | null>(null)
  const [editComment, setEditComment] = useState('')
  const progressSaveTimerRef = useRef<number | null>(null)
  const annotationUnsubscribeRef = useRef<(() => void) | null>(null)
  const bookmarkUnsubscribeRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    initAppStore()

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'f') {
          e.preventDefault()
          setShowSearch(true)
        } else if (e.key === 'b') {
          e.preventDefault()
          addBookmark()
        }
      }
      if (e.key === 'Escape') {
        setShowSearch(false)
        setSelectedAnnotationId(null)
        setEditingAnnotation(null)
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [])

  useEffect(() => {
    const handleAnnotationChange = () => {
      const docState = pdfDocument.getState()
      if (docState.hash) {
        const annotations = annotationModel.getAll()
        idbStore.saveAnnotations(docState.hash, annotations)
      }
    }

    const handleBookmarkChange = () => {
      const docState = pdfDocument.getState()
      if (docState.hash) {
        const bookmarks = bookmarkModel.getAll()
        idbStore.saveBookmarks(docState.hash, bookmarks)
      }
    }

    annotationUnsubscribeRef.current = annotationModel.subscribe(handleAnnotationChange)
    bookmarkUnsubscribeRef.current = bookmarkModel.subscribe(handleBookmarkChange)

    return () => {
      if (annotationUnsubscribeRef.current) {
        annotationUnsubscribeRef.current()
      }
      if (bookmarkUnsubscribeRef.current) {
        bookmarkUnsubscribeRef.current()
      }
    }
  }, [])

  useEffect(() => {
    if (totalPages === 0 || currentPage < 0) return

    if (progressSaveTimerRef.current) {
      clearTimeout(progressSaveTimerRef.current)
    }

    progressSaveTimerRef.current = window.setTimeout(() => {
      const docState = pdfDocument.getState()
      if (docState.hash) {
        const now = Date.now()
        idbStore.saveProgress(docState.hash, {
          pageIndex: currentPage,
          zoom: useAppStore.getState().zoom,
          viewMode: useAppStore.getState().viewMode,
          timestamp: now,
          lastReadAt: now,
        })
      }
    }, 1000)

    return () => {
      if (progressSaveTimerRef.current) {
        clearTimeout(progressSaveTimerRef.current)
      }
    }
  }, [currentPage, totalPages])

  const handleFileUpload = async (file: File) => {
    setIsLoading(true)
    try {
      await pdfDocument.loadFromFile(file)
      const docState = pdfDocument.getState()
      setTotalPages(docState.pageCount)
      idbStore.setCurrentDoc(docState.hash)

      const savedAnnotations = await idbStore.getAnnotations(docState.hash)
      if (savedAnnotations.length > 0) {
        annotationModel.load(savedAnnotations)
      } else {
        annotationModel.clear()
      }

      const savedBookmarks = await idbStore.getBookmarks(docState.hash)
      if (savedBookmarks.length > 0) {
        bookmarkModel.load(savedBookmarks)
      } else {
        bookmarkModel.clear()
      }

      const savedProgress = await idbStore.getProgress(docState.hash)
      if (savedProgress) {
        setCurrentPage(savedProgress.pageIndex)
        useAppStore.getState().setZoom(savedProgress.zoom)
        useAppStore.getState().setViewMode(savedProgress.viewMode)
      } else {
        setCurrentPage(0)
      }

      formModel.clear()
    } catch (error) {
      console.error('加载 PDF 失败:', error)
      alert('加载 PDF 失败，请检查文件是否有效')
    } finally {
      setIsLoading(false)
    }
  }

  const handleAnnotationAdd = useCallback(
    (annotation: Annotation) => {
      annotationModel.add(annotation)
    },
    []
  )

  const handleAnnotationClick = useCallback(
    (annotation: Annotation) => {
      setSelectedAnnotationId(annotation.id)
      setEditingAnnotation(annotation)
      setEditComment(annotation.comment || '')
    },
    [setSelectedAnnotationId]
  )

  const handleAnnotationDelete = useCallback(
    (annotationId: string) => {
      if (confirm('确定要删除这个批注吗？')) {
        annotationModel.delete(annotationId)
        setSelectedAnnotationId(null)
        setEditingAnnotation(null)
      }
    },
    [setSelectedAnnotationId]
  )

  const handleAnnotationUpdateComment = useCallback(() => {
    if (editingAnnotation) {
      annotationModel.update(editingAnnotation.id, {
        comment: editComment,
        updatedAt: Date.now(),
      })
      setEditingAnnotation(null)
    }
  }, [editingAnnotation, editComment])

  const handleAnnotationUpdateColor = useCallback(
    (color: string) => {
      if (editingAnnotation) {
        annotationModel.update(editingAnnotation.id, {
          color,
          updatedAt: Date.now(),
        })
        setEditingAnnotation({ ...editingAnnotation, color })
      }
    },
    [editingAnnotation]
  )

  const addBookmark = useCallback(() => {
    const docState = pdfDocument.getState()
    if (docState.pageCount === 0) return

    const existingBookmark = bookmarkModel
      .getAll()
      .find((b) => b.pageIndex === currentPage)

    if (existingBookmark) {
      bookmarkModel.delete(existingBookmark.id)
    } else {
      bookmarkModel.add(currentPage, `第 ${currentPage + 1} 页书签`)
    }
  }, [currentPage])

  const handleExportPDF = () => {
    alert(
      '导出带批注的 PDF 功能：此功能需要后端支持或使用 pdf-lib 库实现。\n\n当前已实现：\n1. 导出批注 JSON\n2. 导出批注摘要 (Markdown)\n3. 导入批注 JSON'
    )
  }

  const handleGoToPage = (pageIndex: number) => {
    setCurrentPage(pageIndex)
  }

  const handleGoToDestination = (dest: any[]) => {
    if (dest && dest.length > 0) {
      if (typeof dest[0] === 'number') {
        setCurrentPage(dest[0])
      }
    }
  }

  return (
    <div className="h-screen flex flex-col bg-white dark:bg-gray-900">
      <Toolbar onFileUpload={handleFileUpload} onExportPDF={handleExportPDF} />

      <div className="flex-1 flex overflow-hidden relative">
        {showSidebar && (
          <Sidebar
            currentPage={currentPage}
            onGoToPage={handleGoToPage}
            onGoToDestination={handleGoToDestination}
            onAnnotationClick={handleAnnotationClick}
            onAnnotationDelete={handleAnnotationDelete}
          />
        )}

        <div className="flex-1 flex flex-col relative">
          <div className="absolute top-2 right-2 z-40">
            <button
              onClick={() => setShowSearch(!showSearch)}
              className={`toolbar-btn ${showSearch ? 'active' : ''}`}
              title="搜索 (Ctrl+F)"
            >
              <Search size={20} />
            </button>
          </div>

          {showSearch && <SearchPanel onClose={() => setShowSearch(false)} />}

          <PDFViewer
            onAnnotationAdd={handleAnnotationAdd}
            onAnnotationClick={handleAnnotationClick}
          />
        </div>

        {editingAnnotation && (
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 z-50 bg-white dark:bg-gray-800 rounded-lg shadow-xl border border-gray-200 dark:border-gray-700 p-4 w-96 animate-fadeIn">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-medium text-gray-800 dark:text-white">编辑批注</h3>
              <button
                onClick={() => setEditingAnnotation(null)}
                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              >
                ×
              </button>
            </div>

            <div className="mb-3">
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-1">
                批注评论
              </label>
              <textarea
                value={editComment}
                onChange={(e) => setEditComment(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-800 dark:text-white text-sm resize-none"
                rows={3}
                placeholder="添加评论..."
              />
            </div>

            <div className="mb-4">
              <label className="block text-xs text-gray-500 dark:text-gray-400 mb-2">
                批注颜色
              </label>
              <div className="flex gap-2">
                {['#fbbf24', '#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#f97316'].map(
                  (color) => (
                    <button
                      key={color}
                      onClick={() => handleAnnotationUpdateColor(color)}
                      className={`w-8 h-8 rounded-full border-2 ${
                        editingAnnotation.color === color
                          ? 'border-gray-800 dark:border-white'
                          : 'border-transparent'
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  )
                )}
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleAnnotationUpdateComment}
                className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 text-sm font-medium"
              >
                保存
              </button>
              <button
                onClick={() => handleAnnotationDelete(editingAnnotation.id)}
                className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 text-sm font-medium"
              >
                删除
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App
