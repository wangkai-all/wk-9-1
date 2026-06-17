import * as pdfjsLib from 'pdfjs-dist'
import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { OutlineItem, Rect } from '@/types'
import { hashBuffer } from '@/utils'
import type { PDFDocumentState, PageData, PageViewport, RenderOptions, TextContent, TextPosition } from './types'

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString()

export class PDFDocument {
  private state: PDFDocumentState
  private listeners: Set<() => void> = new Set()

  constructor() {
    this.state = {
      doc: null,
      file: null,
      fileUrl: null,
      hash: '',
      title: '',
      pageCount: 0,
      pages: new Map(),
      thumbnails: new Map(),
      outline: [],
      isLoading: false,
      loadProgress: 0,
      error: null,
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener())
  }

  private setState(partial: Partial<PDFDocumentState>): void {
    this.state = { ...this.state, ...partial }
    this.notify()
  }

  getState(): PDFDocumentState {
    return { ...this.state }
  }

  async loadFromFile(file: File): Promise<void> {
    this.setState({ isLoading: true, loadProgress: 0, error: null })

    try {
      const arrayBuffer = await file.arrayBuffer()
      const hash = await hashBuffer(arrayBuffer)

      const loadingTask = pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://unpkg.com/pdfjs-dist@4.0.379/cmaps/',
        cMapPacked: true,
      })

      loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
        if (total > 0) {
          this.setState({ loadProgress: loaded / total })
        }
      }

      const doc = await loadingTask.promise

      const metadata = await doc.getMetadata().catch(() => null)
      const title = (metadata?.info as any)?.Title || file.name.replace(/\.pdf$/i, '')

      const outline = await this.loadOutline(doc)

      this.setState({
        doc,
        file,
        fileUrl: URL.createObjectURL(file),
        hash,
        title,
        pageCount: doc.numPages,
        outline,
        isLoading: false,
        loadProgress: 1,
      })
    } catch (error) {
      this.setState({
        error: error instanceof Error ? error.message : '加载 PDF 失败',
        isLoading: false,
      })
      throw error
    }
  }

  async loadFromUrl(url: string): Promise<void> {
    this.setState({ isLoading: true, loadProgress: 0, error: null })

    try {
      const response = await fetch(url)
      const arrayBuffer = await response.arrayBuffer()
      const file = new File([arrayBuffer], 'document.pdf', { type: 'application/pdf' })
      await this.loadFromFile(file)
    } catch (error) {
      this.setState({
        error: error instanceof Error ? error.message : '加载 PDF 失败',
        isLoading: false,
      })
      throw error
    }
  }

  private async loadOutline(doc: PDFDocumentProxy): Promise<OutlineItem[]> {
    try {
      const pdfjsOutline = await doc.getOutline()
      if (!pdfjsOutline) return []

      const convertOutline = async (items: any[]): Promise<OutlineItem[]> => {
        const result: OutlineItem[] = []
        for (const item of items) {
          let pageIndex = 0
          try {
            if (item.dest) {
              const dest = typeof item.dest === 'string' 
                ? await doc.getDestination(item.dest) 
                : item.dest
              if (dest && dest[0]) {
                const pageRef = dest[0]
                pageIndex = await doc.getPageIndex(pageRef)
              }
            }
          } catch {
            // ignore
          }

          result.push({
            title: item.title,
            pageIndex,
            isExpanded: false,
            children: item.items ? await convertOutline(item.items) : undefined,
          })
        }
        return result
      }

      return await convertOutline(pdfjsOutline)
    } catch {
      return []
    }
  }

  async getPage(pageIndex: number): Promise<PageData> {
    if (!this.state.doc) {
      throw new Error('文档未加载')
    }

    const cached = this.state.pages.get(pageIndex)
    if (cached) {
      return cached
    }

    const page = await this.state.doc.getPage(pageIndex + 1)
    const viewport = page.getViewport({ scale: 1 })

    const pageData: PageData = {
      pageIndex,
      page,
      viewport: {
        width: viewport.width,
        height: viewport.height,
        scale: viewport.scale,
        rotation: viewport.rotation,
        transform: viewport.transform,
      },
    }

    const newPages = new Map(this.state.pages)
    newPages.set(pageIndex, pageData)
    this.setState({ pages: newPages })

    return pageData
  }

  async getPageTextContent(pageIndex: number): Promise<TextContent> {
    const pageData = await this.getPage(pageIndex)
    if (pageData.textContent) {
      return pageData.textContent
    }

    const textContent = await pageData.page.getTextContent()
    
    const newPages = new Map(this.state.pages)
    newPages.set(pageIndex, { ...pageData, textContent: textContent as TextContent })
    this.setState({ pages: newPages })

    return textContent as TextContent
  }

  async getPageViewport(pageIndex: number, options: RenderOptions): Promise<PageViewport> {
    const pageData = await this.getPage(pageIndex)
    const viewport = pageData.page.getViewport({
      scale: options.scale,
      rotation: options.rotation || 0,
    })

    return {
      width: viewport.width,
      height: viewport.height,
      scale: viewport.scale,
      rotation: viewport.rotation,
      transform: viewport.transform,
    }
  }

  async renderPageToCanvas(
    pageIndex: number,
    canvas: HTMLCanvasElement,
    options: RenderOptions
  ): Promise<void> {
    const pageData = await this.getPage(pageIndex)
    const dpr = options.devicePixelRatio || window.devicePixelRatio || 1
    const scale = options.scale * dpr

    const viewport = pageData.page.getViewport({
      scale,
      rotation: options.rotation || 0,
    })

    canvas.width = viewport.width
    canvas.height = viewport.height
    canvas.style.width = `${viewport.width / dpr}px`
    canvas.style.height = `${viewport.height / dpr}px`

    const context = canvas.getContext('2d')
    if (!context) {
      throw new Error('无法获取 Canvas 上下文')
    }

    context.setTransform(dpr, 0, 0, dpr, 0, 0)

    const renderViewport = pageData.page.getViewport({
      scale: options.scale,
      rotation: options.rotation || 0,
    })

    await pageData.page.render({
      canvasContext: context,
      viewport: renderViewport,
    }).promise
  }

  async generateThumbnail(pageIndex: number, maxWidth: number = 200): Promise<string> {
    const cached = this.state.thumbnails.get(pageIndex)
    if (cached) {
      return cached
    }

    const pageData = await this.getPage(pageIndex)
    const scale = maxWidth / pageData.viewport.width

    const canvas = document.createElement('canvas')
    await this.renderPageToCanvas(pageIndex, canvas, { scale })

    const dataUrl = canvas.toDataURL('image/jpeg', 0.8)

    const newThumbnails = new Map(this.state.thumbnails)
    newThumbnails.set(pageIndex, dataUrl)
    this.setState({ thumbnails: newThumbnails })

    return dataUrl
  }

  async getPageText(pageIndex: number): Promise<string> {
    const content = await this.getPageTextContent(pageIndex)
    return content.items.map((item) => item.str).join('')
  }

  async getAllText(): Promise<string[]> {
    const texts: string[] = []
    for (let i = 0; i < this.state.pageCount; i++) {
      texts.push(await this.getPageText(i))
    }
    return texts
  }

  async findTextPositions(pageIndex: number, query: string): Promise<TextPosition[]> {
    if (!query.trim()) return []

    const content = await this.getPageTextContent(pageIndex)
    const pageData = await this.getPage(pageIndex)
    const fullText = content.items.map((item) => item.str).join('')
    const lowerQuery = query.toLowerCase()
    const lowerFullText = fullText.toLowerCase()

    const results: TextPosition[] = []
    let startIndex = 0

    while (startIndex < lowerFullText.length) {
      const foundIndex = lowerFullText.indexOf(lowerQuery, startIndex)
      if (foundIndex === -1) break

      const endIndex = foundIndex + query.length
      const rects = await this.getRectsForTextRange(pageIndex, foundIndex, endIndex)

      if (rects.length > 0) {
        results.push({
          pageIndex,
          startIndex: foundIndex,
          endIndex,
          rects,
          text: fullText.substring(foundIndex, endIndex),
        })
      }

      startIndex = endIndex
    }

    return results
  }

  private async getRectsForTextRange(
    pageIndex: number,
    startCharIndex: number,
    endCharIndex: number
  ): Promise<Rect[]> {
    const content = await this.getPageTextContent(pageIndex)
    const pageData = await this.getPage(pageIndex)
    const viewport = pageData.page.getViewport({ scale: 1 })

    const rects: Rect[] = []
    let charCount = 0

    for (const item of content.items) {
      const itemStart = charCount
      const itemEnd = charCount + item.str.length

      if (itemEnd > startCharIndex && itemStart < endCharIndex) {
        const transform = item.transform
        const x = transform[4]
        const y = viewport.height - transform[5]
        const width = item.width
        const height = transform[0] * 1.2

        const overlapStart = Math.max(startCharIndex, itemStart) - itemStart
        const overlapEnd = Math.min(endCharIndex, itemEnd) - itemStart
        const overlapRatio = (overlapEnd - overlapStart) / item.str.length

        rects.push({
          x: x + (width * overlapStart) / item.str.length,
          y,
          width: width * overlapRatio,
          height,
        })
      }

      charCount = itemEnd
    }

    return this.normalizeRects(rects)
  }

  private normalizeRects(rects: Rect[]): Rect[] {
    if (rects.length <= 1) return rects

    const normalized: Rect[] = []
    const tolerance = 5

    for (const rect of rects) {
      const last = normalized[normalized.length - 1]
      if (
        last &&
        Math.abs(last.y - rect.y) < tolerance &&
        Math.abs(last.height - rect.height) < tolerance &&
        rect.x - (last.x + last.width) < tolerance
      ) {
        last.width = rect.x + rect.width - last.x
      } else {
        normalized.push({ ...rect })
      }
    }

    return normalized
  }

  async getTextPositionAtPoint(pageIndex: number, point: { x: number; y: number }): Promise<number | null> {
    const content = await this.getPageTextContent(pageIndex)
    const pageData = await this.getPage(pageIndex)
    const viewport = pageData.page.getViewport({ scale: 1 })

    let charCount = 0

    for (const item of content.items) {
      const transform = item.transform
      const x = transform[4]
      const y = viewport.height - transform[5]
      const width = item.width
      const height = transform[0] * 1.2

      if (
        point.x >= x &&
        point.x <= x + width &&
        point.y >= y &&
        point.y <= y + height
      ) {
        const relX = (point.x - x) / width
        const charOffset = Math.round(relX * item.str.length)
        return charCount + charOffset
      }

      charCount += item.str.length
    }

    return null
  }

  getSelectionTextAndRects(
    pageIndex: number,
    selection: Selection
  ): { text: string; rects: Rect[] } | null {
    if (selection.rangeCount === 0) return null

    const range = selection.getRangeAt(0)
    const text = range.toString()

    if (!text.trim()) return null

    const rects: Rect[] = []
    const pageContainer = document.querySelector(`[data-page-index="${pageIndex}"]`)
    if (!pageContainer) return null

    const containerRect = pageContainer.getBoundingClientRect()
    const scale = this.state.pages.get(pageIndex)?.viewport.scale || 1

    for (let i = 0; i < range.getClientRects().length; i++) {
      const domRect = range.getClientRects()[i]
      rects.push({
        x: (domRect.left - containerRect.left) / scale,
        y: (domRect.top - containerRect.top) / scale,
        width: domRect.width / scale,
        height: domRect.height / scale,
      })
    }

    return { text, rects }
  }

  cleanup(): void {
    if (this.state.fileUrl) {
      URL.revokeObjectURL(this.state.fileUrl)
    }
    this.state.pages.forEach((pageData) => {
      pageData.page.cleanup()
    })
    if (this.state.doc) {
      this.state.doc.cleanup()
    }
  }
}

export const pdfDocument = new PDFDocument()
