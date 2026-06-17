export type AnnotationType =
  | 'highlight'
  | 'underline'
  | 'strikeout'
  | 'note'
  | 'textbox'
  | 'stamp'
  | 'drawing'
  | 'shape'
  | 'text-selection'

export type ShapeType = 'rectangle' | 'circle' | 'line' | 'arrow'

export interface Point {
  x: number
  y: number
}

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface TextRange {
  startIndex: number
  endIndex: number
  text: string
}

export interface BaseAnnotation {
  id: string
  type: AnnotationType
  pageIndex: number
  color: string
  createdAt: number
  updatedAt: number
  author?: string
  comment?: string
}

export interface TextMarkAnnotation extends BaseAnnotation {
  type: 'highlight' | 'underline' | 'strikeout' | 'text-selection'
  rects: Rect[]
  text: string
  textRange?: TextRange
}

export interface NoteAnnotation extends BaseAnnotation {
  type: 'note'
  position: Point
  content: string
  icon?: string
}

export interface TextBoxAnnotation extends BaseAnnotation {
  type: 'textbox'
  position: Point
  width: number
  height: number
  content: string
  fontSize?: number
  fontFamily?: string
}

export interface StampAnnotation extends BaseAnnotation {
  type: 'stamp'
  position: Point
  width: number
  height: number
  label: string
}

export interface DrawingAnnotation extends BaseAnnotation {
  type: 'drawing'
  paths: Point[][]
  lineWidth: number
}

export interface ShapeAnnotation extends BaseAnnotation {
  type: 'shape'
  shapeType: ShapeType
  startPoint: Point
  endPoint: Point
  lineWidth: number
  fill?: boolean
}

export type Annotation =
  | TextMarkAnnotation
  | NoteAnnotation
  | TextBoxAnnotation
  | StampAnnotation
  | DrawingAnnotation
  | ShapeAnnotation

export interface Bookmark {
  id: string
  pageIndex: number
  position?: Point
  label: string
  createdAt: number
}

export interface OutlineItem {
  title: string
  pageIndex: number
  position?: Point
  children?: OutlineItem[]
  isExpanded?: boolean
}

export interface TextPosition {
  rect: Rect
  text: string
  startIndex: number
}

export interface SearchResult {
  pageIndex: number
  count: number
  matches: TextPosition[]
}

export interface FormField {
  id: string
  pageIndex: number
  type: 'text' | 'checkbox' | 'radio' | 'select' | 'signature'
  name: string
  value: string | boolean
  rect: Rect
}

export interface ReadingProgress {
  pdfHash: string
  pageIndex: number
  scrollPosition?: number
  zoom: number
  viewMode: ViewMode
  lastReadAt: number
  timestamp: number
}

export type ViewMode = 'single' | 'continuous' | 'double'

export interface PDFDocumentMeta {
  hash: string
  title?: string
  author?: string
  subject?: string
  pageCount: number
  fileSize: number
  addedAt: number
  lastOpenedAt: number
}

export interface AppState {
  darkMode: boolean
  viewMode: ViewMode
  zoom: number
  fitMode: 'width' | 'height' | 'actual' | null
  currentPage: number
  totalPages: number
  isLoading: boolean
  activeTool: AnnotationType | 'select' | 'pan'
  activeColor: string
  activeLineWidth: number
  showSidebar: boolean
  sidebarTab: 'thumbnails' | 'outline' | 'annotations' | 'bookmarks'
  searchQuery: string
  searchResults: SearchResult[]
  currentSearchIndex: number
  selectedAnnotationId: string | null
}

export interface ToolHandler<T extends Annotation = Annotation> {
  type: AnnotationType | 'select' | 'pan'
  onMouseDown?: (e: MouseEvent, pageIndex: number, point: Point) => void
  onMouseMove?: (e: MouseEvent, pageIndex: number, point: Point) => void
  onMouseUp?: (e: MouseEvent, pageIndex: number, point: Point) => T | null
  onTextSelection?: (text: string, rects: Rect[], pageIndex: number) => T | null
  createAnnotation?: (partial: Partial<T>) => T
  render?: (annotation: T, container: HTMLElement) => HTMLElement
}

export type AnnotationFilter = {
  pageIndex?: number
  type?: AnnotationType
  author?: string
  searchQuery?: string
}
