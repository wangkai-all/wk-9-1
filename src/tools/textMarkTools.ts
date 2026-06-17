import type { TextMarkAnnotation, Rect } from '@/types'
import { BaseTool } from './base'

export class HighlightTool extends BaseTool<TextMarkAnnotation> {
  type: 'highlight' = 'highlight'

  onTextSelection(text: string, rects: Rect[], pageIndex: number): TextMarkAnnotation | null {
    if (!text.trim() || rects.length === 0) return null

    const now = Date.now()
    return {
      id: this.generateId(),
      type: 'highlight',
      pageIndex,
      color: '#fef08a',
      rects,
      text,
      createdAt: now,
      updatedAt: now,
    }
  }

  protected createAnnotationFromPoints(): TextMarkAnnotation | null {
    return null
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

export class UnderlineTool extends BaseTool<TextMarkAnnotation> {
  type: 'underline' = 'underline'

  onTextSelection(text: string, rects: Rect[], pageIndex: number): TextMarkAnnotation | null {
    if (!text.trim() || rects.length === 0) return null

    const now = Date.now()
    return {
      id: this.generateId(),
      type: 'underline',
      pageIndex,
      color: '#3b82f6',
      rects,
      text,
      createdAt: now,
      updatedAt: now,
    }
  }

  protected createAnnotationFromPoints(): TextMarkAnnotation | null {
    return null
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

export class StrikeoutTool extends BaseTool<TextMarkAnnotation> {
  type: 'strikeout' = 'strikeout'

  onTextSelection(text: string, rects: Rect[], pageIndex: number): TextMarkAnnotation | null {
    if (!text.trim() || rects.length === 0) return null

    const now = Date.now()
    return {
      id: this.generateId(),
      type: 'strikeout',
      pageIndex,
      color: '#ef4444',
      rects,
      text,
      createdAt: now,
      updatedAt: now,
    }
  }

  protected createAnnotationFromPoints(): TextMarkAnnotation | null {
    return null
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}

export class TextSelectionTool extends BaseTool<TextMarkAnnotation> {
  type: 'text-selection' = 'text-selection'

  onTextSelection(text: string, rects: Rect[], pageIndex: number): TextMarkAnnotation | null {
    if (!text.trim() || rects.length === 0) return null

    const now = Date.now()
    return {
      id: this.generateId(),
      type: 'text-selection',
      pageIndex,
      color: '#c4b5fd',
      rects,
      text,
      createdAt: now,
      updatedAt: now,
    }
  }

  protected createAnnotationFromPoints(): TextMarkAnnotation | null {
    return null
  }

  private generateId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  }
}
