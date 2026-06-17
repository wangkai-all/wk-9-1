import React, { useEffect, useRef, useCallback, useState } from 'react'
import { PDFPage } from './PDFPage'
import { useAppStore } from '@/store'
import { pdfDocument } from '@/core/pdf'
import { annotationModel } from '@/core/annotation'
import type { Annotation, Rect } from '@/types'

interface PDFViewerProps {
  onAnnotationAdd: (annotation: Annotation) => void
  onAnnotationClick: (annotation: Annotation) => void
}

export const PDFViewer: React.FC<PDFViewerProps> = ({ onAnnotationAdd, onAnnotationClick }) => {
  const {
    viewMode,
    zoom,
    fitMode,
    currentPage,
    totalPages,
    darkMode,
    searchResults,
    currentSearchIndex,
    setCurrentPage,
    setZoom,
    setFitMode,
  } = useAppStore()

  const viewerContainerRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState<number[]>([])
  const [visiblePages, setVisiblePages] = useState<Set<number>>(new Set())
  const annotations = annotationModel.getAll()
  const selectedAnnotationId = useAppStore((state) => state.selectedAnnotationId)

  useEffect(() => {
    const docState = pdfDocument.getState()
    if (docState.doc && docState.pageCount > 0) {
      setPages(Array.from({ length: docState.pageCount }, (_, i) => i))
    } else {
      setPages([])
    }
  }, [pdfDocument.getState().doc, pdfDocument.getState().pageCount])

  useEffect(() => {
    if (fitMode === 'width' && viewerContainerRef.current && totalPages > 0) {
      const containerWidth = viewerContainerRef.current.clientWidth - 48
      pdfDocument.getPageViewport(0, { scale: 1 }).then((viewport) => {
        const newZoom = containerWidth / viewport.width
        setZoom(newZoom)
      })
    }
  }, [fitMode, totalPages, setZoom])

  useEffect(() => {
    const container = viewerContainerRef.current
    if (!container) return

    const handleScroll = () => {
      if (viewMode !== 'continuous') return

      const pageElements = container.querySelectorAll('.pdf-page')
      const containerRect = container.getBoundingClientRect()
      const newVisiblePages = new Set<number>()
      let closestPage = currentPage
      let closestDistance = Infinity

      pageElements.forEach((el) => {
        const pageIndex = parseInt(el.getAttribute('data-page-index') || '0', 10)
        const rect = el.getBoundingClientRect()
        const isVisible = rect.top < containerRect.bottom && rect.bottom > containerRect.top

        if (isVisible) {
          newVisiblePages.add(pageIndex)
          const distance = Math.abs(rect.top - containerRect.top)
          if (distance < closestDistance) {
            closestDistance = distance
            closestPage = pageIndex
          }
        }
      })

      setVisiblePages(newVisiblePages)
      if (closestPage !== currentPage) {
        setCurrentPage(closestPage)
      }
    }

    container.addEventListener('scroll', handleScroll)
    handleScroll()

    return () => container.removeEventListener('scroll', handleScroll)
  }, [viewMode, currentPage, setCurrentPage])

  useEffect(() => {
    if (viewMode === 'continuous' || !viewerContainerRef.current || totalPages === 0) return

    const pageElements = viewerContainerRef.current.querySelectorAll('.pdf-page')
    pageElements.forEach((el) => {
      const pageIndex = parseInt(el.getAttribute('data-page-index') || '0', 10)
      if (pageIndex === currentPage) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    })
  }, [currentPage, viewMode, totalPages])

  useEffect(() => {
    if (searchResults.length > 0 && currentSearchIndex >= 0 && viewerContainerRef.current) {
      const result = searchResults[currentSearchIndex]
      const pageElement = viewerContainerRef.current.querySelector(
        `[data-page-index="${result.pageIndex}"]`
      )
      if (pageElement) {
        pageElement.scrollIntoView({ behavior: 'smooth', block: 'center' })
        setCurrentPage(result.pageIndex)
      }
    }
  }, [currentSearchIndex, searchResults, setCurrentPage])

  const handleTextSelection = useCallback(
    (text: string, rects: Rect[], pageIndex: number) => {
      // 文本选择处理已在 PDFPage 中通过 toolManager 处理
    },
    []
  )

  const renderPages = () => {
    if (viewMode === 'single') {
      return (
        <div className="flex flex-col items-center py-8">
          <PDFPage
            key={currentPage}
            pageIndex={currentPage}
            scale={zoom}
            isActive={true}
            annotations={annotations.filter((a) => a.pageIndex === currentPage)}
            selectedAnnotationId={selectedAnnotationId}
            onAnnotationClick={onAnnotationClick}
            onAnnotationAdd={onAnnotationAdd}
            onTextSelection={handleTextSelection}
          />
        </div>
      )
    }

    if (viewMode === 'double') {
      const pagePairs: number[][] = []
      for (let i = 0; i < pages.length; i += 2) {
        pagePairs.push(pages.slice(i, i + 2))
      }

      return (
        <div className="flex flex-col items-center py-8 gap-8">
          {pagePairs.map((pair, pairIndex) => (
            <div key={pairIndex} className="flex gap-4 justify-center">
              {pair.map((pageIndex) => (
                <PDFPage
                  key={pageIndex}
                  pageIndex={pageIndex}
                  scale={zoom}
                  isActive={pageIndex === currentPage}
                  annotations={annotations.filter((a) => a.pageIndex === pageIndex)}
                  selectedAnnotationId={selectedAnnotationId}
                  onAnnotationClick={onAnnotationClick}
                  onAnnotationAdd={onAnnotationAdd}
                  onTextSelection={handleTextSelection}
                />
              ))}
            </div>
          ))}
        </div>
      )
    }

    return (
      <div className="flex flex-col items-center py-8 gap-4">
        {pages.map((pageIndex) => (
          <PDFPage
            key={pageIndex}
            pageIndex={pageIndex}
            scale={zoom}
            isActive={pageIndex === currentPage}
            annotations={annotations.filter((a) => a.pageIndex === pageIndex)}
            selectedAnnotationId={selectedAnnotationId}
            onAnnotationClick={onAnnotationClick}
            onAnnotationAdd={onAnnotationAdd}
            onTextSelection={handleTextSelection}
          />
        ))}
      </div>
    )
  }

  if (totalPages === 0) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <div className="text-center text-gray-500 dark:text-gray-400">
          <p className="text-xl mb-2">请上传 PDF 文件开始阅读</p>
          <p className="text-sm">点击工具栏的上传按钮选择 PDF 文件</p>
        </div>
      </div>
    )
  }

  return (
    <div
      ref={viewerContainerRef}
      className={`flex-1 overflow-auto ${
        darkMode ? 'bg-gray-900' : 'bg-gray-100'
      }`}
    >
      {renderPages()}
    </div>
  )
}

export default PDFViewer
