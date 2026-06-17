import type { DrawingAnnotation, ShapeAnnotation, Point, ShapeType } from '@/types'
import { BaseTool } from './base'
import { simplifyPath } from '@/utils'

export class DrawingTool extends BaseTool<DrawingAnnotation> {
  type: 'drawing' = 'drawing'
  private color: string = '#000000'
  private lineWidth: number = 2

  setColor(color: string): void {
    this.color = color
  }

  setLineWidth(width: number): void {
    this.lineWidth = width
  }

  onMouseDown(e: MouseEvent, pageIndex: number, point: Point): void {
    super.onMouseDown?.(e, pageIndex, point)
    this.tempPaths.push([point])
  }

  onMouseMove(e: MouseEvent, pageIndex: number, point: Point): void {
    if (!this.isDrawing || this.tempPaths.length === 0) return
    this.currentPoint = point
    const currentPath = this.tempPaths[this.tempPaths.length - 1]
    currentPath.push(point)
    this.tempPoints.push(point)
  }

  onMouseUp(e: MouseEvent, pageIndex: number, point: Point): DrawingAnnotation | null {
    if (!this.isDrawing || this.tempPaths.length === 0) {
      this.cancel()
      return null
    }

    this.isDrawing = false
    
    const simplifiedPaths = this.tempPaths.map((path) => simplifyPath(path, 2))
    
    const hasValidPath = simplifiedPaths.some((path) => path.length >= 2)
    if (!hasValidPath) {
      this.cancel()
      return null
    }

    const now = Date.now()
    const annotation: DrawingAnnotation = {
      id: this.generateId(),
      type: 'drawing',
      pageIndex,
      paths: simplifiedPaths,
      color: this.color,
      lineWidth: this.lineWidth,
      createdAt: now,
      updatedAt: now,
    }

    this.cancel()
    return annotation
  }

  protected createAnnotationFromPoints(): DrawingAnnotation | null {
    return null
  }

  getTempPaths(): Point[][] {
    return this.tempPaths
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

export class ShapeTool extends BaseTool<ShapeAnnotation> {
  type: 'shape' = 'shape'
  private shapeType: ShapeType = 'rectangle'
  private color: string = '#3b82f6'
  private lineWidth: number = 2
  private fill: boolean = false

  setShapeType(type: ShapeType): void {
    this.shapeType = type
  }

  getShapeType(): ShapeType {
    return this.shapeType
  }

  setColor(color: string): void {
    this.color = color
  }

  setLineWidth(width: number): void {
    this.lineWidth = width
  }

  setFill(fill: boolean): void {
    this.fill = fill
  }

  onMouseUp(e: MouseEvent, pageIndex: number, point: Point): ShapeAnnotation | null {
    if (!this.startPoint) return null

    const width = Math.abs(point.x - this.startPoint.x)
    const height = Math.abs(point.y - this.startPoint.y)

    if (width < 5 && height < 5) {
      this.cancel()
      return null
    }

    this.isDrawing = false

    const now = Date.now()
    const annotation: ShapeAnnotation = {
      id: this.generateId(),
      type: 'shape',
      pageIndex,
      shapeType: this.shapeType,
      startPoint: this.startPoint,
      endPoint: point,
      color: this.color,
      lineWidth: this.lineWidth,
      fill: this.fill,
      createdAt: now,
      updatedAt: now,
    }

    this.cancel()
    return annotation
  }

  protected createAnnotationFromPoints(): ShapeAnnotation | null {
    return null
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

export class SelectTool extends BaseTool {
  type: 'select' = 'select'

  protected createAnnotationFromPoints(): null {
    return null
  }
}

export class PanTool extends BaseTool {
  type: 'pan' = 'pan'

  protected createAnnotationFromPoints(): null {
    return null
  }
}
