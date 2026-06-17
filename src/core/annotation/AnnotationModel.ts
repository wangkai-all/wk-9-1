import type {
  Annotation,
  AnnotationType,
  AnnotationFilter,
  TextMarkAnnotation,
  NoteAnnotation,
  TextBoxAnnotation,
  StampAnnotation,
  DrawingAnnotation,
  ShapeAnnotation,
  Point,
  Rect,
  ShapeType,
} from '@/types'
import { generateId } from '@/utils'

export class AnnotationModel {
  private annotations: Map<string, Annotation> = new Map()
  private listeners: Set<() => void> = new Set()

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener())
  }

  getAll(): Annotation[] {
    return Array.from(this.annotations.values()).sort(
      (a, b) => a.createdAt - b.createdAt
    )
  }

  getById(id: string): Annotation | undefined {
    return this.annotations.get(id)
  }

  getByPage(pageIndex: number): Annotation[] {
    return this.getAll().filter((a) => a.pageIndex === pageIndex)
  }

  getByType(type: AnnotationType): Annotation[] {
    return this.getAll().filter((a) => a.type === type)
  }

  filter(filter: AnnotationFilter): Annotation[] {
    let results = this.getAll()

    if (filter.pageIndex !== undefined) {
      results = results.filter((a) => a.pageIndex === filter.pageIndex)
    }

    if (filter.type !== undefined) {
      results = results.filter((a) => a.type === filter.type)
    }

    if (filter.author !== undefined) {
      results = results.filter((a) => a.author === filter.author)
    }

    if (filter.searchQuery !== undefined && filter.searchQuery.trim()) {
      const query = filter.searchQuery.toLowerCase()
      results = results.filter((a) => {
        if ('text' in a && a.text.toLowerCase().includes(query)) return true
        if ('content' in a && a.content.toLowerCase().includes(query)) return true
        if ('label' in a && a.label.toLowerCase().includes(query)) return true
        if (a.comment && a.comment.toLowerCase().includes(query)) return true
        return false
      })
    }

    return results
  }

  add(annotation: Annotation): Annotation {
    this.annotations.set(annotation.id, annotation)
    this.notify()
    return annotation
  }

  addTextMark(
    type: 'highlight' | 'underline' | 'strikeout' | 'text-selection',
    pageIndex: number,
    rects: Rect[],
    text: string,
    color: string,
    comment?: string
  ): TextMarkAnnotation {
    const now = Date.now()
    const annotation: TextMarkAnnotation = {
      id: generateId(),
      type,
      pageIndex,
      color,
      rects,
      text,
      createdAt: now,
      updatedAt: now,
      comment,
    }
    return this.add(annotation) as TextMarkAnnotation
  }

  addNote(
    pageIndex: number,
    position: Point,
    content: string,
    color: string,
    icon?: string,
    comment?: string
  ): NoteAnnotation {
    const now = Date.now()
    const annotation: NoteAnnotation = {
      id: generateId(),
      type: 'note',
      pageIndex,
      position,
      content,
      color,
      icon: icon || 'sticky-note',
      createdAt: now,
      updatedAt: now,
      comment,
    }
    return this.add(annotation) as NoteAnnotation
  }

  addTextBox(
    pageIndex: number,
    position: Point,
    width: number,
    height: number,
    content: string,
    color: string,
    fontSize?: number,
    fontFamily?: string,
    comment?: string
  ): TextBoxAnnotation {
    const now = Date.now()
    const annotation: TextBoxAnnotation = {
      id: generateId(),
      type: 'textbox',
      pageIndex,
      position,
      width,
      height,
      content,
      color,
      fontSize,
      fontFamily,
      createdAt: now,
      updatedAt: now,
      comment,
    }
    return this.add(annotation) as TextBoxAnnotation
  }

  addStamp(
    pageIndex: number,
    position: Point,
    width: number,
    height: number,
    label: string,
    color: string,
    comment?: string
  ): StampAnnotation {
    const now = Date.now()
    const annotation: StampAnnotation = {
      id: generateId(),
      type: 'stamp',
      pageIndex,
      position,
      width,
      height,
      label,
      color,
      createdAt: now,
      updatedAt: now,
      comment,
    }
    return this.add(annotation) as StampAnnotation
  }

  addDrawing(
    pageIndex: number,
    paths: Point[][],
    color: string,
    lineWidth: number,
    comment?: string
  ): DrawingAnnotation {
    const now = Date.now()
    const annotation: DrawingAnnotation = {
      id: generateId(),
      type: 'drawing',
      pageIndex,
      paths,
      color,
      lineWidth,
      createdAt: now,
      updatedAt: now,
      comment,
    }
    return this.add(annotation) as DrawingAnnotation
  }

  addShape(
    pageIndex: number,
    shapeType: ShapeType,
    startPoint: Point,
    endPoint: Point,
    color: string,
    lineWidth: number,
    fill?: boolean,
    comment?: string
  ): ShapeAnnotation {
    const now = Date.now()
    const annotation: ShapeAnnotation = {
      id: generateId(),
      type: 'shape',
      pageIndex,
      shapeType,
      startPoint,
      endPoint,
      color,
      lineWidth,
      fill,
      createdAt: now,
      updatedAt: now,
      comment,
    }
    return this.add(annotation) as ShapeAnnotation
  }

  update(id: string, updates: Partial<Annotation>): Annotation | null {
    const annotation = this.annotations.get(id)
    if (!annotation) return null

    const updated = {
      ...annotation,
      ...updates,
      updatedAt: Date.now(),
    } as Annotation

    this.annotations.set(id, updated)
    this.notify()
    return updated
  }

  updateColor(id: string, color: string): Annotation | null {
    return this.update(id, { color })
  }

  updateComment(id: string, comment: string): Annotation | null {
    return this.update(id, { comment })
  }

  moveAnnotation(id: string, offset: Point): Annotation | null {
    const annotation = this.annotations.get(id)
    if (!annotation) return null

    const updates: any = {}

    if ('position' in annotation) {
      updates.position = {
        x: annotation.position.x + offset.x,
        y: annotation.position.y + offset.y,
      }
    } else if ('startPoint' in annotation && 'endPoint' in annotation) {
      updates.startPoint = {
        x: annotation.startPoint.x + offset.x,
        y: annotation.startPoint.y + offset.y,
      }
      updates.endPoint = {
        x: annotation.endPoint.x + offset.x,
        y: annotation.endPoint.y + offset.y,
      }
    } else if ('rects' in annotation) {
      updates.rects = annotation.rects.map((r) => ({
        ...r,
        x: r.x + offset.x,
        y: r.y + offset.y,
      }))
    } else if ('paths' in annotation) {
      updates.paths = annotation.paths.map((path) =>
        path.map((p) => ({
          x: p.x + offset.x,
          y: p.y + offset.y,
        }))
      )
    }

    return this.update(id, updates)
  }

  resizeAnnotation(id: string, newBounds: Partial<Annotation>): Annotation | null {
    return this.update(id, newBounds)
  }

  delete(id: string): boolean {
    const result = this.annotations.delete(id)
    if (result) {
      this.notify()
    }
    return result
  }

  deleteByPage(pageIndex: number): number {
    const pageAnnotations = this.getByPage(pageIndex)
    pageAnnotations.forEach((a) => this.annotations.delete(a.id))
    if (pageAnnotations.length > 0) {
      this.notify()
    }
    return pageAnnotations.length
  }

  deleteByType(type: AnnotationType): number {
    const typeAnnotations = this.getByType(type)
    typeAnnotations.forEach((a) => this.annotations.delete(a.id))
    if (typeAnnotations.length > 0) {
      this.notify()
    }
    return typeAnnotations.length
  }

  clear(): void {
    this.annotations.clear()
    this.notify()
  }

  load(annotations: Annotation[]): void {
    this.annotations.clear()
    annotations.forEach((a) => this.annotations.set(a.id, a))
    this.notify()
  }

  getStats(): {
    total: number
    byType: Record<AnnotationType, number>
    byPage: Record<number, number>
  } {
    const all = this.getAll()
    const byType: Record<string, number> = {}
    const byPage: Record<number, number> = {}

    all.forEach((a) => {
      byType[a.type] = (byType[a.type] || 0) + 1
      byPage[a.pageIndex] = (byPage[a.pageIndex] || 0) + 1
    })

    return {
      total: all.length,
      byType: byType as Record<AnnotationType, number>,
      byPage,
    }
  }

  findAtPoint(pageIndex: number, point: Point): Annotation | null {
    const pageAnnotations = this.getByPage(pageIndex)
    
    for (const annotation of pageAnnotations) {
      if (this.isPointInAnnotation(point, annotation)) {
        return annotation
      }
    }

    return null
  }

  private isPointInAnnotation(point: Point, annotation: Annotation): boolean {
    const hitPadding = 5

    if ('position' in annotation) {
      const pos = annotation.position
      const width = 'width' in annotation ? annotation.width : 24
      const height = 'height' in annotation ? annotation.height : 24
      return (
        point.x >= pos.x - hitPadding &&
        point.x <= pos.x + width + hitPadding &&
        point.y >= pos.y - hitPadding &&
        point.y <= pos.y + height + hitPadding
      )
    }

    if ('rects' in annotation) {
      return annotation.rects.some(
        (r) =>
          point.x >= r.x - hitPadding &&
          point.x <= r.x + r.width + hitPadding &&
          point.y >= r.y - hitPadding &&
          point.y <= r.y + r.height + hitPadding
      )
    }

    if ('startPoint' in annotation && 'endPoint' in annotation) {
      const dx = annotation.endPoint.x - annotation.startPoint.x
      const dy = annotation.endPoint.y - annotation.startPoint.y
      const length = Math.sqrt(dx * dx + dy * dy)
      
      if (length === 0) {
        return (
          Math.abs(point.x - annotation.startPoint.x) <= hitPadding &&
          Math.abs(point.y - annotation.startPoint.y) <= hitPadding
        )
      }

      const t = Math.max(
        0,
        Math.min(
          1,
          ((point.x - annotation.startPoint.x) * dx + (point.y - annotation.startPoint.y) * dy) /
            (length * length)
        )
      )

      const projX = annotation.startPoint.x + t * dx
      const projY = annotation.startPoint.y + t * dy

      return (
        Math.sqrt((point.x - projX) ** 2 + (point.y - projY) ** 2) <= hitPadding
      )
    }

    if ('paths' in annotation) {
      for (const path of annotation.paths) {
        for (let i = 0; i < path.length - 1; i++) {
          const p1 = path[i]
          const p2 = path[i + 1]
          const dx = p2.x - p1.x
          const dy = p2.y - p1.y
          const length = Math.sqrt(dx * dx + dy * dy)

          if (length === 0) {
            if (
              Math.abs(point.x - p1.x) <= hitPadding &&
              Math.abs(point.y - p1.y) <= hitPadding
            ) {
              return true
            }
            continue
          }

          const t = Math.max(
            0,
            Math.min(
              1,
              ((point.x - p1.x) * dx + (point.y - p1.y) * dy) / (length * length)
            )
          )

          const projX = p1.x + t * dx
          const projY = p1.y + t * dy

          if (Math.sqrt((point.x - projX) ** 2 + (point.y - projY) ** 2) <= hitPadding) {
            return true
          }
        }
      }
    }

    return false
  }
}

export const annotationModel = new AnnotationModel()
