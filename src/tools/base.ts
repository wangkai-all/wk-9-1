import type { Annotation, AnnotationType, Point, Rect, ToolHandler } from '@/types'
import { generateId } from '@/utils'

export abstract class BaseTool<T extends Annotation = Annotation> implements ToolHandler<T> {
  abstract type: AnnotationType | 'select' | 'pan'
  
  protected isDrawing: boolean = false
  protected startPoint: Point | null = null
  protected currentPoint: Point | null = null
  protected currentPageIndex: number = -1
  protected tempPoints: Point[] = []
  protected tempPaths: Point[][] = []

  onMouseDown?(e: MouseEvent, pageIndex: number, point: Point): void {
    this.isDrawing = true
    this.startPoint = point
    this.currentPoint = point
    this.currentPageIndex = pageIndex
    this.tempPoints = [point]
  }

  onMouseMove?(e: MouseEvent, pageIndex: number, point: Point): void {
    if (!this.isDrawing) return
    this.currentPoint = point
    this.tempPoints.push(point)
  }

  onMouseUp?(e: MouseEvent, pageIndex: number, point: Point): T | null {
    if (!this.isDrawing) return null
    
    this.isDrawing = false
    this.currentPoint = point
    
    const annotation = this.createAnnotationFromPoints()
    
    this.startPoint = null
    this.currentPoint = null
    this.tempPoints = []
    
    return annotation
  }

  onTextSelection?(text: string, rects: Rect[], pageIndex: number): T | null {
    return null
  }

  protected abstract createAnnotationFromPoints(): T | null

  createAnnotation?(partial: Partial<T>): T {
    const now = Date.now()
    return {
      id: generateId(),
      type: this.type as AnnotationType,
      pageIndex: this.currentPageIndex,
      color: '#fef08a',
      createdAt: now,
      updatedAt: now,
      ...partial,
    } as T
  }

  cancel(): void {
    this.isDrawing = false
    this.startPoint = null
    this.currentPoint = null
    this.tempPoints = []
    this.tempPaths = []
  }

  getTempPoints(): Point[] {
    return this.tempPoints
  }

  getStartPoint(): Point | null {
    return this.startPoint
  }

  getCurrentPoint(): Point | null {
    return this.currentPoint
  }

  isActive(): boolean {
    return this.isDrawing
  }
}
