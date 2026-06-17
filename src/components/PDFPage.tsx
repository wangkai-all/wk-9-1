import React, { useEffect, useRef, useState, useCallback } from 'react'
import type { Annotation, Point, Rect } from '@/types'
import { pdfDocument } from '@/core/pdf'
import { annotationRenderer } from '@/layers/annotation-layer'
import { toolManager } from '@/tools'
import { useAppStore } from '@/store'
import { getEventPoint, DEFAULT_COLORS, DEFAULT_LINE_WIDTHS } from '@/utils'

interface PDFPageProps {
  pageIndex: number
  scale: number
  isActive?: boolean
  annotations: Annotation[]
  selectedAnnotationId: string | null
  onAnnotationClick: (annotation: Annotation) => void
  onAnnotationAdd: (annotation: Annotation) => void
  onTextSelection?: (text: string, rects: Rect[], pageIndex: number) => void
}

export const PDFPage: React.FC<PDFPageProps> = ({
  pageIndex,
  scale,
  isActive = false,
  annotations,
  selectedAnnotationId,
  onAnnotationClick,
  onAnnotationAdd,
  onTextSelection,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerRef = useRef<HTMLDivElement>(null)
  const annotationLayerRef = useRef<HTMLDivElement>(null)
  const tempLayerRef = useRef<HTMLDivElement>(null)
  const pageContainerRef = useRef<HTMLDivElement>(null)
  const pageDataRef = useRef<any>(null)
  const [isRendering, setIsRendering] = useState(false)
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 })
  const [tempDrawing, setTempDrawing] = useState<string>('')

  const darkMode = useAppStore((state) => state.darkMode)
  const activeTool = useAppStore((state) => state.activeTool)
  const activeColor = useAppStore((state) => state.activeColor)
  const activeLineWidth = useAppStore((state) => state.activeLineWidth)

  useEffect(() => {
    toolManager.setToolColor(activeTool, activeColor)
    toolManager.setToolLineWidth(activeTool, activeLineWidth)
  }, [activeTool, activeColor, activeLineWidth])

  useEffect(() => {
    const renderPage = async () => {
      if (!canvasRef.current) {
        return
      }

      setIsRendering(true)
      try {
        const pageData = await pdfDocument.getPage(pageIndex)
        pageDataRef.current = pageData

        const viewport = await pdfDocument.getPageViewport(pageIndex, { scale })
        setPageSize({ width: viewport.width, height: viewport.height })

        await pdfDocument.renderPageToCanvas(pageIndex, canvasRef.current, { scale })

        if (textLayerRef.current) {
          const textContent = await pdfDocument.getPageTextContent(pageIndex)
          const textDivs: HTMLElement[] = []
          textLayerRef.current.innerHTML = ''

          for (const item of textContent.items) {
            if (!('str' in item)) continue

            const tx = item.transform
            const style = textContent.styles[item.fontName]
            const fontHeight = Math.sqrt(tx[2] * tx[2] + tx[3] * tx[3]) * (style.ascent || 1)

            const div = document.createElement('span')
            div.textContent = item.str
            div.style.position = 'absolute'
            div.style.left = `${tx[4] * scale}px`
            div.style.top = `${(viewport.height - tx[5]) * scale}px`
            div.style.fontSize = `${fontHeight * scale}px`
            div.style.fontFamily = style.fontFamily
            div.style.width = `${item.width * scale}px`
            div.style.height = `${fontHeight * 1.2 * scale}px`
            div.style.transformOrigin = '0% 0%'

            if (item.dir === 'rtl') {
              div.style.direction = 'rtl'
            }

            textDivs.push(div)
            textLayerRef.current.appendChild(div)
          }
        }

        renderAnnotations()
      } catch (error) {
        console.error('渲染页面失败:', error)
      } finally {
        setIsRendering(false)
      }
    }

    renderPage()
  }, [pageIndex, scale])

  const renderAnnotations = useCallback(() => {
    if (annotationLayerRef.current && pageDataRef.current) {
      const viewport = pageDataRef.current.viewport
      const context = {
        scale,
        pageWidth: viewport.width,
        pageHeight: viewport.height,
        isSelected: false,
        isDarkMode: darkMode,
      }

      annotationLayerRef.current.innerHTML = ''

      for (const annotation of annotations) {
        const annContext = {
          ...context,
          isSelected: annotation.id === selectedAnnotationId,
        }
        const element = annotationRenderer.render(
          annotation,
          annotationLayerRef.current,
          annContext
        )
        if (element) {
          element.dataset.annotationId = annotation.id
          element.dataset.annotationType = annotation.type
          element.addEventListener('click', (e) => {
            e.stopPropagation()
            onAnnotationClick(annotation)
          })
          annotationLayerRef.current.appendChild(element)
        }
      }
    }
  }, [annotations, selectedAnnotationId, scale, darkMode, onAnnotationClick])

  useEffect(() => {
    renderAnnotations()
  }, [renderAnnotations])

  const handleMouseDown = (e: React.MouseEvent) => {
    if (pageContainerRef.current) {
      const point = getEventPoint(e.nativeEvent, pageContainerRef.current)
      const pdfPoint = { x: point.x / scale, y: point.y / scale }
      toolManager.handleMouseDown(e.nativeEvent, pageIndex, pdfPoint)
    }
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!pageContainerRef.current || !toolManager.isDrawing()) return

    const point = getEventPoint(e.nativeEvent, pageContainerRef.current)
    const pdfPoint = { x: point.x / scale, y: point.y / scale }
    toolManager.handleMouseMove(e.nativeEvent, pageIndex, pdfPoint)

    updateTempDrawing()
  }

  const handleMouseUp = (e: React.MouseEvent) => {
    if (!pageContainerRef.current) return

    const point = getEventPoint(e.nativeEvent, pageContainerRef.current)
    const pdfPoint = { x: point.x / scale, y: point.y / scale }

    const annotation = toolManager.handleMouseUp(e.nativeEvent, pageIndex, pdfPoint)

    if (annotation) {
      onAnnotationAdd(annotation)
    }

    setTempDrawing('')
  }

  const updateTempDrawing = () => {
    const drawingTool = toolManager.getDrawingTool()
    const shapeTool = toolManager.getShapeTool()

    let tempHtml = ''

    if (drawingTool && drawingTool.isActive()) {
      const paths = drawingTool.getTempPaths()
      const currentPath = paths[paths.length - 1]
      if (currentPath && currentPath.length >= 2) {
        tempHtml = annotationRenderer.renderTemporaryDrawing(
          currentPath,
          activeColor,
          activeLineWidth,
          scale
        )
      }
    } else if (shapeTool && shapeTool.isActive()) {
      const startPoint = shapeTool.getStartPoint()
      const currentPoint = shapeTool.getCurrentPoint()
      if (startPoint && currentPoint) {
        tempHtml = annotationRenderer.renderTemporaryShape(
          shapeTool.getShapeType(),
          startPoint,
          currentPoint,
          activeColor,
          activeLineWidth,
          scale,
          false
        )
      }
    }

    setTempDrawing(tempHtml)
  }

  const handleSelectionChange = () => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed) return

    const text = selection.toString()
    if (!text.trim()) return

    const rects: Rect[] = []
    const container = pageContainerRef.current
    if (!container) return

    const containerRect = container.getBoundingClientRect()

    for (let i = 0; i < selection.rangeCount; i++) {
      const range = selection.getRangeAt(i)
      const domRect = range.getBoundingClientRect()
      rects.push({
        x: (domRect.left - containerRect.left) / scale,
        y: (domRect.top - containerRect.top) / scale,
        width: domRect.width / scale,
        height: domRect.height / scale,
      })
    }

    if (rects.length > 0 && onTextSelection) {
      const annotation = toolManager.handleTextSelection(text, rects, pageIndex)
      if (annotation) {
        onAnnotationAdd(annotation)
      }
      selection.removeAllRanges()
    }
  }

  return (
    <div
      ref={pageContainerRef}
      className="pdf-page"
      data-page-index={pageIndex}
      style={{
        width: pageSize.width,
        height: pageSize.height,
        filter: darkMode ? 'invert(0.9) hue-rotate(180deg)' : 'none',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      onMouseUpCapture={handleSelectionChange}
    >
      {isRendering && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/80 z-50">
          <div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent" />
        </div>
      )}

      <canvas ref={canvasRef} className="block" />

      <div ref={textLayerRef} className="text-layer" />

      <div
        ref={annotationLayerRef}
        className={`annotation-layer ${activeTool !== 'pan' ? 'interactive' : ''}`}
      />

      <div
        ref={tempLayerRef}
        className="absolute inset-0 pointer-events-none"
        dangerouslySetInnerHTML={{ __html: tempDrawing }}
      />
    </div>
  )
}

export default PDFPage
