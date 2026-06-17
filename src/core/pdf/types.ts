import type { PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import type { OutlineItem, Rect } from '@/types'

export interface PageViewport {
  width: number
  height: number
  scale: number
  rotation: number
  transform: number[]
}

export interface PageData {
  pageIndex: number
  page: PDFPageProxy
  viewport: PageViewport
  textContent?: TextContent
}

export interface TextContent {
  items: TextItem[]
  styles: Record<string, TextStyle>
}

export interface TextItem {
  str: string
  dir: string
  transform: number[]
  width: number
  height: number
  fontName: string
  hasEOL: boolean
}

export interface TextStyle {
  fontFamily: string
  ascent: number
  descent: number
  vertical: boolean
}

export interface PDFDocumentState {
  doc: PDFDocumentProxy | null
  file: File | null
  fileUrl: string | null
  hash: string
  title: string
  pageCount: number
  pages: Map<number, PageData>
  thumbnails: Map<number, string>
  outline: OutlineItem[]
  isLoading: boolean
  loadProgress: number
  error: string | null
}

export interface RenderOptions {
  scale: number
  rotation?: number
  devicePixelRatio?: number
}

export interface TextPosition {
  pageIndex: number
  startIndex: number
  endIndex: number
  rects: Rect[]
  text: string
}
