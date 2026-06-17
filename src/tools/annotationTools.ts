import type { NoteAnnotation, TextBoxAnnotation, StampAnnotation, Point } from '@/types'
import { BaseTool } from './base'

export class NoteTool extends BaseTool<NoteAnnotation> {
  type: 'note' = 'note'

  onMouseUp(e: MouseEvent, pageIndex: number, point: Point): NoteAnnotation | null {
    if (!this.startPoint) return null
    
    const now = Date.now()
    return {
      id: this.generateId(),
      type: 'note',
      pageIndex,
      position: point,
      content: '',
      color: '#fef08a',
      icon: 'sticky-note',
      createdAt: now,
      updatedAt: now,
    }
  }

  protected createAnnotationFromPoints(): NoteAnnotation | null {
    return null
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

export class TextBoxTool extends BaseTool<TextBoxAnnotation> {
  type: 'textbox' = 'textbox'

  onMouseUp(e: MouseEvent, pageIndex: number, point: Point): TextBoxAnnotation | null {
    if (!this.startPoint) return null

    const width = Math.abs(point.x - this.startPoint.x)
    const height = Math.abs(point.y - this.startPoint.y)

    if (width < 20 || height < 20) return null

    const now = Date.now()
    return {
      id: this.generateId(),
      type: 'textbox',
      pageIndex,
      position: {
        x: Math.min(this.startPoint.x, point.x),
        y: Math.min(this.startPoint.y, point.y),
      },
      width,
      height,
      content: '',
      color: '#000000',
      fontSize: 14,
      createdAt: now,
      updatedAt: now,
    }
  }

  protected createAnnotationFromPoints(): TextBoxAnnotation | null {
    return null
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

export class StampTool extends BaseTool<StampAnnotation> {
  type: 'stamp' = 'stamp'
  
  private defaultLabels = ['APPROVED', 'REJECTED', 'DRAFT', 'FINAL', 'URGENT', 'CONFIDENTIAL']
  private currentLabel: string = 'APPROVED'

  setLabel(label: string): void {
    this.currentLabel = label
  }

  getLabels(): string[] {
    return this.defaultLabels
  }

  onMouseUp(e: MouseEvent, pageIndex: number, point: Point): StampAnnotation | null {
    const label = this.currentLabel
    const width = 120
    const height = 40

    const now = Date.now()
    return {
      id: this.generateId(),
      type: 'stamp',
      pageIndex,
      position: {
        x: point.x - width / 2,
        y: point.y - height / 2,
      },
      width,
      height,
      label,
      color: '#ef4444',
      createdAt: now,
      updatedAt: now,
    }
  }

  protected createAnnotationFromPoints(): StampAnnotation | null {
    return null
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}
