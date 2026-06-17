import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { TextContent, TextItem, TextStyle } from '../pdf/types'

export interface TextLayerOptions {
  scale: number
  rotate?: number
}

export class TextLayer {
  private container: HTMLElement | null = null
  private page: PDFPageProxy | null = null
  private textContent: TextContent | null = null
  private scale: number = 1
  private rotate: number = 0
  private textItems: Array<{ element: HTMLElement; text: string; rect: DOMRect }> = []

  setContainer(container: HTMLElement): void {
    this.container = container
  }

  async render(
    page: PDFPageProxy,
    textContent: TextContent,
    options: TextLayerOptions
  ): Promise<void> {
    if (!this.container) {
      throw new Error('TextLayer container not set')
    }

    this.page = page
    this.textContent = textContent
    this.scale = options.scale
    this.rotate = options.rotate || 0

    this.container.innerHTML = ''
    this.textItems = []

    const viewport = page.getViewport({ scale: this.scale, rotation: this.rotate })
    const textDivs: HTMLElement[] = []

    for (const item of textContent.items) {
      if (!('str' in item)) continue

      const tx = item.transform
      const angle = Math.atan2(tx[1], tx[0])
      const style = textContent.styles[item.fontName]
      
      let fontHeight = Math.sqrt(tx[2] * tx[2] + tx[3] * tx[3])
      if (style.ascent) {
        fontHeight *= style.ascent
      }

      const left = tx[4] * this.scale
      const top = (viewport.height - tx[5]) * this.scale
      const width = item.width * this.scale

      const div = document.createElement('span')
      div.textContent = item.str
      div.style.left = `${left}px`
      div.style.top = `${top}px`
      div.style.fontSize = `${fontHeight}px`
      div.style.fontFamily = style.fontFamily
      div.style.transform = `rotate(${angle}rad)`
      div.style.width = `${width}px`
      div.style.height = `${fontHeight * 1.2}px`

      if (item.dir === 'rtl') {
        div.style.direction = 'rtl'
      }

      textDivs.push(div)
      this.container.appendChild(div)

      const rect = new DOMRect(left, top, width, fontHeight * 1.2)
      this.textItems.push({ element: div, text: item.str, rect })
    }
  }

  getText(): string {
    return this.textItems.map((item) => item.text).join('')
  }

  findText(query: string): Array<{ start: number; end: number; rects: DOMRect[] }> {
    if (!query.trim()) return []

    const fullText = this.getText()
    const lowerQuery = query.toLowerCase()
    const lowerFullText = fullText.toLowerCase()

    const results: Array<{ start: number; end: number; rects: DOMRect[] }> = []
    let startIndex = 0

    while (startIndex < lowerFullText.length) {
      const foundIndex = lowerFullText.indexOf(lowerQuery, startIndex)
      if (foundIndex === -1) break

      const endIndex = foundIndex + query.length
      const rects = this.getRectsForRange(foundIndex, endIndex)

      if (rects.length > 0) {
        results.push({ start: foundIndex, end: endIndex, rects })
      }

      startIndex = endIndex
    }

    return results
  }

  private getRectsForRange(startIndex: number, endIndex: number): DOMRect[] {
    const rects: DOMRect[] = []
    let charCount = 0

    for (const item of this.textItems) {
      const itemStart = charCount
      const itemEnd = charCount + item.text.length

      if (itemEnd > startIndex && itemStart < endIndex) {
        const overlapStart = Math.max(startIndex, itemStart) - itemStart
        const overlapEnd = Math.min(endIndex, itemEnd) - itemStart
        const overlapRatio = (overlapEnd - overlapStart) / item.text.length

        if (overlapRatio > 0) {
          const rect = item.rect
          const newRect = new DOMRect(
            rect.x + (rect.width * overlapStart) / item.text.length,
            rect.y,
            rect.width * overlapRatio,
            rect.height
          )
          rects.push(newRect)
        }
      }

      charCount = itemEnd
    }

    return this.mergeAdjacentRects(rects)
  }

  private mergeAdjacentRects(rects: DOMRect[]): DOMRect[] {
    if (rects.length <= 1) return rects

    const merged: DOMRect[] = []
    const tolerance = 3

    for (const rect of rects) {
      const last = merged[merged.length - 1]
      if (
        last &&
        Math.abs(last.y - rect.y) < tolerance &&
        Math.abs(last.height - rect.height) < tolerance &&
        rect.x - (last.x + last.width) < tolerance
      ) {
        merged[merged.length - 1] = new DOMRect(
          last.x,
          last.y,
          rect.x + rect.width - last.x,
          last.height
        )
      } else {
        merged.push(new DOMRect(rect.x, rect.y, rect.width, rect.height))
      }
    }

    return merged
  }

  getSelectionRects(selection: Selection): DOMRect[] | null {
    if (selection.rangeCount === 0) return null

    const range = selection.getRangeAt(0)
    const rects: DOMRect[] = []

    for (let i = 0; i < range.getClientRects().length; i++) {
      rects.push(range.getClientRects()[i])
    }

    return rects.length > 0 ? rects : null
  }

  getTextAtPoint(x: number, y: number): { text: string; index: number } | null {
    for (const item of this.textItems) {
      if (
        x >= item.rect.x &&
        x <= item.rect.x + item.rect.width &&
        y >= item.rect.y &&
        y <= item.rect.y + item.rect.height
      ) {
        const relX = (x - item.rect.x) / item.rect.width
        const charIndex = Math.round(relX * item.text.length)
        return { text: item.text, index: charIndex }
      }
    }
    return null
  }

  clear(): void {
    if (this.container) {
      this.container.innerHTML = ''
    }
    this.textItems = []
  }

  destroy(): void {
    this.clear()
    this.container = null
    this.page = null
    this.textContent = null
  }
}

export class TextSearch {
  private results: Array<{
    pageIndex: number
    start: number
    end: number
    rects: DOMRect[]
    text: string
  }> = []
  private currentIndex: number = -1
  private query: string = ''

  async search(
    doc: PDFDocumentProxy,
    query: string,
    onProgress?: (current: number, total: number) => void
  ): Promise<void> {
    this.query = query
    this.results = []
    this.currentIndex = -1

    if (!query.trim()) return

    const numPages = doc.numPages
    const lowerQuery = query.toLowerCase()

    for (let i = 0; i < numPages; i++) {
      const page = await doc.getPage(i + 1)
      const textContent = (await page.getTextContent()) as unknown as TextContent
      const fullText = textContent.items
        .filter((item): item is TextItem => 'str' in item)
        .map((item) => item.str)
        .join('')

      const lowerFullText = fullText.toLowerCase()
      let startIndex = 0

      while (startIndex < lowerFullText.length) {
        const foundIndex = lowerFullText.indexOf(lowerQuery, startIndex)
        if (foundIndex === -1) break

        const endIndex = foundIndex + query.length
        const rects = await this.getRectsForPageRange(page, textContent, foundIndex, endIndex)

        if (rects.length > 0) {
          this.results.push({
            pageIndex: i,
            start: foundIndex,
            end: endIndex,
            rects,
            text: fullText.substring(foundIndex, endIndex),
          })
        }

        startIndex = endIndex
      }

      page.cleanup()
      onProgress?.(i + 1, numPages)
    }
  }

  private async getRectsForPageRange(
    page: PDFPageProxy,
    textContent: TextContent,
    startIndex: number,
    endIndex: number
  ): Promise<DOMRect[]> {
    const viewport = page.getViewport({ scale: 1 })
    const rects: DOMRect[] = []
    let charCount = 0

    const items = textContent.items.filter((item): item is TextItem => 'str' in item)

    for (const item of items) {
      const itemStart = charCount
      const itemEnd = charCount + item.str.length

      if (itemEnd > startIndex && itemStart < endIndex) {
        const tx = item.transform
        const style = textContent.styles[item.fontName]
        const fontHeight = Math.sqrt(tx[2] * tx[2] + tx[3] * tx[3]) * (style.ascent || 1)

        const x = tx[4]
        const y = viewport.height - tx[5]
        const width = item.width

        const overlapStart = Math.max(startIndex, itemStart) - itemStart
        const overlapEnd = Math.min(endIndex, itemEnd) - itemStart
        const overlapRatio = (overlapEnd - overlapStart) / item.str.length

        rects.push(
          new DOMRect(
            x + (width * overlapStart) / item.str.length,
            y,
            width * overlapRatio,
            fontHeight * 1.2
          )
        )
      }

      charCount = itemEnd
    }

    return rects
  }

  getResults(): typeof this.results {
    return [...this.results]
  }

  getCurrentIndex(): number {
    return this.currentIndex
  }

  getQuery(): string {
    return this.query
  }

  next(): typeof this.results[0] | null {
    if (this.results.length === 0) return null
    this.currentIndex = (this.currentIndex + 1) % this.results.length
    return this.results[this.currentIndex]
  }

  prev(): typeof this.results[0] | null {
    if (this.results.length === 0) return null
    this.currentIndex =
      this.currentIndex <= 0 ? this.results.length - 1 : this.currentIndex - 1
    return this.results[this.currentIndex]
  }

  getCount(): { current: number; total: number } {
    return {
      current: this.currentIndex + 1,
      total: this.results.length,
    }
  }

  clear(): void {
    this.results = []
    this.currentIndex = -1
    this.query = ''
  }
}
