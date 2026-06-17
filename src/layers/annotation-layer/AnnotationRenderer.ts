import type { Annotation, TextMarkAnnotation, NoteAnnotation, TextBoxAnnotation, StampAnnotation, DrawingAnnotation, ShapeAnnotation, Point } from '@/types'
import { hexToRgba } from '@/utils'

export interface RenderContext {
  scale: number
  pageWidth: number
  pageHeight: number
  isSelected: boolean
  isDarkMode: boolean
}

export class AnnotationRenderer {
  private renderers: Map<string, (annotation: any, container: HTMLElement, context: RenderContext) => HTMLElement> = new Map()

  constructor() {
    this.registerRenderer('highlight', this.renderHighlight.bind(this))
    this.registerRenderer('underline', this.renderUnderline.bind(this))
    this.registerRenderer('strikeout', this.renderStrikeout.bind(this))
    this.registerRenderer('text-selection', this.renderTextSelection.bind(this))
    this.registerRenderer('note', this.renderNote.bind(this))
    this.registerRenderer('textbox', this.renderTextBox.bind(this))
    this.registerRenderer('stamp', this.renderStamp.bind(this))
    this.registerRenderer('drawing', this.renderDrawing.bind(this))
    this.registerRenderer('shape', this.renderShape.bind(this))
  }

  registerRenderer(
    type: string,
    renderer: (annotation: any, container: HTMLElement, context: RenderContext) => HTMLElement
  ): void {
    this.renderers.set(type, renderer)
  }

  render(annotation: Annotation, container: HTMLElement, context: RenderContext): HTMLElement | null {
    const renderer = this.renderers.get(annotation.type)
    if (!renderer) return null
    return renderer(annotation, container, context)
  }

  renderAll(
    annotations: Annotation[],
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement[] {
    container.innerHTML = ''
    const elements: HTMLElement[] = []

    for (const annotation of annotations) {
      const element = this.render(annotation, container, context)
      if (element) {
        element.dataset.annotationId = annotation.id
        element.dataset.annotationType = annotation.type
        container.appendChild(element)
        elements.push(element)
      }
    }

    return elements
  }

  private renderHighlight(
    annotation: TextMarkAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    const wrapper = document.createElement('div')
    wrapper.className = 'highlight-annotation'

    for (const rect of annotation.rects) {
      const div = document.createElement('div')
      div.style.position = 'absolute'
      div.style.left = `${rect.x * context.scale}px`
      div.style.top = `${rect.y * context.scale}px`
      div.style.width = `${rect.width * context.scale}px`
      div.style.height = `${rect.height * context.scale}px`
      div.style.backgroundColor = hexToRgba(annotation.color, 0.4)
      div.style.borderRadius = '2px'
      wrapper.appendChild(div)
    }

    if (context.isSelected) {
      wrapper.style.outline = '2px solid #3b82f6'
      wrapper.style.outlineOffset = '2px'
    }

    return wrapper
  }

  private renderUnderline(
    annotation: TextMarkAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    const wrapper = document.createElement('div')
    wrapper.className = 'underline-annotation'

    for (const rect of annotation.rects) {
      const div = document.createElement('div')
      div.style.position = 'absolute'
      div.style.left = `${rect.x * context.scale}px`
      div.style.top = `${rect.y * context.scale}px`
      div.style.width = `${rect.width * context.scale}px`
      div.style.height = `${rect.height * context.scale}px`
      div.style.borderBottom = `2px solid ${annotation.color}`
      wrapper.appendChild(div)
    }

    if (context.isSelected) {
      wrapper.style.outline = '2px solid #3b82f6'
      wrapper.style.outlineOffset = '2px'
    }

    return wrapper
  }

  private renderStrikeout(
    annotation: TextMarkAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    const wrapper = document.createElement('div')
    wrapper.className = 'strikeout-annotation'

    for (const rect of annotation.rects) {
      const div = document.createElement('div')
      div.style.position = 'absolute'
      div.style.left = `${rect.x * context.scale}px`
      div.style.top = `${rect.y * context.scale}px`
      div.style.width = `${rect.width * context.scale}px`
      div.style.height = `${rect.height * context.scale}px`
      div.style.textDecoration = 'line-through'
      div.style.textDecorationColor = annotation.color
      div.style.textDecorationThickness = '2px'
      wrapper.appendChild(div)
    }

    if (context.isSelected) {
      wrapper.style.outline = '2px solid #3b82f6'
      wrapper.style.outlineOffset = '2px'
    }

    return wrapper
  }

  private renderTextSelection(
    annotation: TextMarkAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    return this.renderHighlight(annotation, container, context)
  }

  private renderNote(
    annotation: NoteAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    const div = document.createElement('div')
    div.className = 'note-annotation'
    div.style.left = `${annotation.position.x * context.scale}px`
    div.style.top = `${annotation.position.y * context.scale}px`
    div.style.backgroundColor = annotation.color
    div.style.borderRadius = '4px'
    div.style.boxShadow = '0 2px 8px rgba(0,0,0,0.2)'

    const icon = document.createElement('span')
    icon.textContent = '📝'
    icon.style.fontSize = '14px'
    div.appendChild(icon)

    if (context.isSelected) {
      div.style.outline = '2px solid #3b82f6'
      div.style.outlineOffset = '2px'
    }

    div.title = annotation.content || annotation.comment || ''

    return div
  }

  private renderTextBox(
    annotation: TextBoxAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    const div = document.createElement('div')
    div.className = 'textbox-annotation'
    div.style.left = `${annotation.position.x * context.scale}px`
    div.style.top = `${annotation.position.y * context.scale}px`
    div.style.width = `${annotation.width * context.scale}px`
    div.style.height = `${annotation.height * context.scale}px`
    div.style.borderColor = annotation.color
    div.style.color = annotation.color
    div.style.fontSize = `${(annotation.fontSize || 14) * context.scale}px`
    div.contentEditable = 'false'
    div.textContent = annotation.content

    if (context.isSelected) {
      div.style.outline = '2px solid #3b82f6'
      div.style.outlineOffset = '2px'
    }

    return div
  }

  private renderStamp(
    annotation: StampAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    const div = document.createElement('div')
    div.className = 'stamp-annotation'
    div.style.left = `${annotation.position.x * context.scale}px`
    div.style.top = `${annotation.position.y * context.scale}px`
    div.style.width = `${annotation.width * context.scale}px`
    div.style.height = `${annotation.height * context.scale}px`
    div.style.borderColor = annotation.color
    div.style.color = annotation.color
    div.style.opacity = '0.8'
    div.style.display = 'flex'
    div.style.alignItems = 'center'
    div.style.justifyContent = 'center'
    div.textContent = annotation.label

    if (context.isSelected) {
      div.style.outline = '2px solid #3b82f6'
      div.style.outlineOffset = '2px'
    }

    return div
  }

  private renderDrawing(
    annotation: DrawingAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'drawing-annotation')
    svg.setAttribute('width', '100%')
    svg.setAttribute('height', '100%')
    svg.style.position = 'absolute'
    svg.style.left = '0'
    svg.style.top = '0'

    for (const path of annotation.paths) {
      if (path.length < 2) continue

      const pathElement = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      let d = `M ${path[0].x * context.scale} ${path[0].y * context.scale}`
      
      for (let i = 1; i < path.length; i++) {
        d += ` L ${path[i].x * context.scale} ${path[i].y * context.scale}`
      }

      pathElement.setAttribute('d', d)
      pathElement.setAttribute('fill', 'none')
      pathElement.setAttribute('stroke', annotation.color)
      pathElement.setAttribute('stroke-width', String(annotation.lineWidth * context.scale))
      pathElement.setAttribute('stroke-linecap', 'round')
      pathElement.setAttribute('stroke-linejoin', 'round')

      svg.appendChild(pathElement)
    }

    if (context.isSelected) {
      svg.style.outline = '2px solid #3b82f6'
      svg.style.outlineOffset = '2px'
    }

    return svg as unknown as HTMLElement
  }

  private renderShape(
    annotation: ShapeAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('class', 'shape-annotation')
    svg.setAttribute('width', '100%')
    svg.setAttribute('height', '100%')
    svg.style.position = 'absolute'
    svg.style.left = '0'
    svg.style.top = '0'

    const x1 = annotation.startPoint.x * context.scale
    const y1 = annotation.startPoint.y * context.scale
    const x2 = annotation.endPoint.x * context.scale
    const y2 = annotation.endPoint.y * context.scale
    const width = Math.abs(x2 - x1)
    const height = Math.abs(y2 - y1)
    const minX = Math.min(x1, x2)
    const minY = Math.min(y1, y2)

    let element: SVGElement

    switch (annotation.shapeType) {
      case 'rectangle':
        element = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
        element.setAttribute('x', String(minX))
        element.setAttribute('y', String(minY))
        element.setAttribute('width', String(width))
        element.setAttribute('height', String(height))
        element.setAttribute('fill', annotation.fill ? hexToRgba(annotation.color, 0.2) : 'none')
        element.setAttribute('stroke', annotation.color)
        element.setAttribute('stroke-width', String(annotation.lineWidth * context.scale))
        break

      case 'circle':
        element = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse')
        element.setAttribute('cx', String((x1 + x2) / 2))
        element.setAttribute('cy', String((y1 + y2) / 2))
        element.setAttribute('rx', String(width / 2))
        element.setAttribute('ry', String(height / 2))
        element.setAttribute('fill', annotation.fill ? hexToRgba(annotation.color, 0.2) : 'none')
        element.setAttribute('stroke', annotation.color)
        element.setAttribute('stroke-width', String(annotation.lineWidth * context.scale))
        break

      case 'line':
        element = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        element.setAttribute('x1', String(x1))
        element.setAttribute('y1', String(y1))
        element.setAttribute('x2', String(x2))
        element.setAttribute('y2', String(y2))
        element.setAttribute('stroke', annotation.color)
        element.setAttribute('stroke-width', String(annotation.lineWidth * context.scale))
        element.setAttribute('stroke-linecap', 'round')
        break

      case 'arrow':
        element = document.createElementNS('http://www.w3.org/2000/svg', 'g')
        
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        line.setAttribute('x1', String(x1))
        line.setAttribute('y1', String(y1))
        line.setAttribute('x2', String(x2))
        line.setAttribute('y2', String(y2))
        line.setAttribute('stroke', annotation.color)
        line.setAttribute('stroke-width', String(annotation.lineWidth * context.scale))
        line.setAttribute('stroke-linecap', 'round')
        element.appendChild(line)

        const arrowSize = 10 * context.scale
        const angle = Math.atan2(y2 - y1, x2 - x1)
        const arrowPoint1 = {
          x: x2 - arrowSize * Math.cos(angle - Math.PI / 6),
          y: y2 - arrowSize * Math.sin(angle - Math.PI / 6),
        }
        const arrowPoint2 = {
          x: x2 - arrowSize * Math.cos(angle + Math.PI / 6),
          y: y2 - arrowSize * Math.sin(angle + Math.PI / 6),
        }

        const arrowLine1 = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        arrowLine1.setAttribute('x1', String(x2))
        arrowLine1.setAttribute('y1', String(y2))
        arrowLine1.setAttribute('x2', String(arrowPoint1.x))
        arrowLine1.setAttribute('y2', String(arrowPoint1.y))
        arrowLine1.setAttribute('stroke', annotation.color)
        arrowLine1.setAttribute('stroke-width', String(annotation.lineWidth * context.scale))
        arrowLine1.setAttribute('stroke-linecap', 'round')
        element.appendChild(arrowLine1)

        const arrowLine2 = document.createElementNS('http://www.w3.org/2000/svg', 'line')
        arrowLine2.setAttribute('x1', String(x2))
        arrowLine2.setAttribute('y1', String(y2))
        arrowLine2.setAttribute('x2', String(arrowPoint2.x))
        arrowLine2.setAttribute('y2', String(arrowPoint2.y))
        arrowLine2.setAttribute('stroke', annotation.color)
        arrowLine2.setAttribute('stroke-width', String(annotation.lineWidth * context.scale))
        arrowLine2.setAttribute('stroke-linecap', 'round')
        element.appendChild(arrowLine2)
        break

      default:
        element = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    }

    svg.appendChild(element)

    if (context.isSelected) {
      svg.style.outline = '2px solid #3b82f6'
      svg.style.outlineOffset = '2px'
    }

    return svg as unknown as HTMLElement
  }

  renderTemporaryDrawing(
    points: Point[],
    color: string,
    lineWidth: number,
    scale: number
  ): string {
    if (points.length < 2) return ''

    let d = `M ${points[0].x * scale} ${points[0].y * scale}`
    for (let i = 1; i < points.length; i++) {
      d += ` L ${points[i].x * scale} ${points[i].y * scale}`
    }

    return `
      <svg class="drawing-annotation" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;">
        <path d="${d}" fill="none" stroke="${color}" stroke-width="${lineWidth * scale}" stroke-linecap="round" stroke-linejoin="round" opacity="0.8" />
      </svg>
    `
  }

  renderTemporaryShape(
    shapeType: string,
    startPoint: Point,
    endPoint: Point,
    color: string,
    lineWidth: number,
    scale: number,
    fill?: boolean
  ): string {
    const x1 = startPoint.x * scale
    const y1 = startPoint.y * scale
    const x2 = endPoint.x * scale
    const y2 = endPoint.y * scale
    const width = Math.abs(x2 - x1)
    const height = Math.abs(y2 - y1)
    const minX = Math.min(x1, x2)
    const minY = Math.min(y1, y2)

    let shapeSvg = ''

    switch (shapeType) {
      case 'rectangle':
        shapeSvg = `<rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="${fill ? hexToRgba(color, 0.2) : 'none'}" stroke="${color}" stroke-width="${lineWidth * scale}" />`
        break
      case 'circle':
        shapeSvg = `<ellipse cx="${(x1 + x2) / 2}" cy="${(y1 + y2) / 2}" rx="${width / 2}" ry="${height / 2}" fill="${fill ? hexToRgba(color, 0.2) : 'none'}" stroke="${color}" stroke-width="${lineWidth * scale}" />`
        break
      case 'line':
        shapeSvg = `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${lineWidth * scale}" stroke-linecap="round" />`
        break
      case 'arrow':
        const arrowSize = 10 * scale
        const angle = Math.atan2(y2 - y1, x2 - x1)
        const ap1x = x2 - arrowSize * Math.cos(angle - Math.PI / 6)
        const ap1y = y2 - arrowSize * Math.sin(angle - Math.PI / 6)
        const ap2x = x2 - arrowSize * Math.cos(angle + Math.PI / 6)
        const ap2y = y2 - arrowSize * Math.sin(angle + Math.PI / 6)
        shapeSvg = `
          <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${lineWidth * scale}" stroke-linecap="round" />
          <line x1="${x2}" y1="${y2}" x2="${ap1x}" y2="${ap1y}" stroke="${color}" stroke-width="${lineWidth * scale}" stroke-linecap="round" />
          <line x1="${x2}" y1="${y2}" x2="${ap2x}" y2="${ap2y}" stroke="${color}" stroke-width="${lineWidth * scale}" stroke-linecap="round" />
        `
        break
    }

    return `
      <svg style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;">
        ${shapeSvg}
      </svg>
    `
  }

  renderSearchHighlight(rects: DOMRect[], isActive: boolean, scale: number): string {
    const highlights = rects.map(
      (rect) => `
        <div class="search-highlight ${isActive ? 'active' : ''}" 
             style="left:${rect.left * scale}px;top:${rect.top * scale}px;width:${rect.width * scale}px;height:${rect.height * scale}px;">
        </div>
      `
    ).join('')

    return highlights
  }
}

export const annotationRenderer = new AnnotationRenderer()
