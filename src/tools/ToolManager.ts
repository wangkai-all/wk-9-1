import type { Annotation, AnnotationType, Point, Rect, ToolHandler } from '@/types'
import { BaseTool } from './base'
import { HighlightTool, UnderlineTool, StrikeoutTool, TextSelectionTool } from './textMarkTools'
import { NoteTool, TextBoxTool, StampTool } from './annotationTools'
import { DrawingTool, ShapeTool, SelectTool, PanTool } from './drawingTools'

export class ToolManager {
  private tools: Map<string, BaseTool> = new Map()
  private activeTool: BaseTool | null = null
  private listeners: Set<(tool: BaseTool | null) => void> = new Set()

  constructor() {
    this.registerTool('select', new SelectTool())
    this.registerTool('pan', new PanTool())
    this.registerTool('highlight', new HighlightTool())
    this.registerTool('underline', new UnderlineTool())
    this.registerTool('strikeout', new StrikeoutTool())
    this.registerTool('text-selection', new TextSelectionTool())
    this.registerTool('note', new NoteTool())
    this.registerTool('textbox', new TextBoxTool())
    this.registerTool('stamp', new StampTool())
    this.registerTool('drawing', new DrawingTool())
    this.registerTool('shape', new ShapeTool())
    
    this.setActiveTool('select')
  }

  registerTool(type: string, tool: BaseTool): void {
    this.tools.set(type, tool)
  }

  getTool(type: string): BaseTool | undefined {
    return this.tools.get(type)
  }

  setActiveTool(type: string): void {
    if (this.activeTool) {
      this.activeTool.cancel()
    }
    this.activeTool = this.tools.get(type) || null
    this.notifyListeners()
  }

  getActiveTool(): BaseTool | null {
    return this.activeTool
  }

  getActiveToolType(): string {
    return this.activeTool?.type || 'select'
  }

  subscribe(listener: (tool: BaseTool | null) => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.activeTool))
  }

  handleMouseDown(e: MouseEvent, pageIndex: number, point: Point): void {
    this.activeTool?.onMouseDown?.(e, pageIndex, point)
  }

  handleMouseMove(e: MouseEvent, pageIndex: number, point: Point): void {
    this.activeTool?.onMouseMove?.(e, pageIndex, point)
  }

  handleMouseUp(e: MouseEvent, pageIndex: number, point: Point): Annotation | null {
    return this.activeTool?.onMouseUp?.(e, pageIndex, point) || null
  }

  handleTextSelection(text: string, rects: Rect[], pageIndex: number): Annotation | null {
    return this.activeTool?.onTextSelection?.(text, rects, pageIndex) || null
  }

  cancelActiveTool(): void {
    this.activeTool?.cancel()
  }

  isDrawing(): boolean {
    return this.activeTool?.isActive() || false
  }

  getDrawingTool(): DrawingTool | null {
    return this.tools.get('drawing') as DrawingTool || null
  }

  getShapeTool(): ShapeTool | null {
    return this.tools.get('shape') as ShapeTool || null
  }

  getStampTool(): StampTool | null {
    return this.tools.get('stamp') as StampTool || null
  }

  getAvailableTools(): string[] {
    return Array.from(this.tools.keys())
  }

  setToolColor(toolType: string, color: string): void {
    const tool = this.tools.get(toolType)
    if (tool && 'setColor' in tool) {
      (tool as any).setColor(color)
    }
  }

  setToolLineWidth(toolType: string, width: number): void {
    const tool = this.tools.get(toolType)
    if (tool && 'setLineWidth' in tool) {
      (tool as any).setLineWidth(width)
    }
  }
}

export const toolManager = new ToolManager()
