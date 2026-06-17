import type { Annotation, PDFDocumentMeta } from '@/types'
import { downloadFile, formatDate } from '@/utils'

export interface ExportOptions {
  includeComments?: boolean
  includeAuthor?: boolean
  includeTimestamps?: boolean
  filterByPage?: number[]
  filterByType?: string[]
}

export interface ExportSummary {
  totalAnnotations: number
  byType: Record<string, number>
  byPage: Record<number, number>
  exportDate: string
  documentTitle?: string
}

export class AnnotationExporter {
  async exportToJSON(
    annotations: Annotation[],
    options: ExportOptions = {},
    docMeta?: PDFDocumentMeta
  ): Promise<void> {
    let filteredAnnotations = [...annotations]

    if (options.filterByPage) {
      filteredAnnotations = filteredAnnotations.filter((a) =>
        options.filterByPage!.includes(a.pageIndex)
      )
    }

    if (options.filterByType) {
      filteredAnnotations = filteredAnnotations.filter((a) =>
        options.filterByType!.includes(a.type)
      )
    }

    const exportData = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      document: docMeta
        ? {
            title: docMeta.title,
            hash: docMeta.hash,
            pageCount: docMeta.pageCount,
          }
        : undefined,
      annotations: filteredAnnotations.map((ann) => {
        const { id, type, pageIndex, color, createdAt, updatedAt, ...rest } = ann
        const result: any = { id, type, pageIndex, color }

        if (options.includeTimestamps !== false) {
          result.createdAt = createdAt
          result.updatedAt = updatedAt
        }

        if (options.includeAuthor && (ann as any).author) {
          result.author = (ann as any).author
        }

        if (options.includeComments !== false && ann.comment) {
          result.comment = ann.comment
        }

        return { ...result, ...rest }
      }),
    }

    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json',
    })

    const filename = `annotations_${Date.now()}.json`
    downloadFile(blob, filename)
  }

  async exportSummary(
    annotations: Annotation[],
    docMeta?: PDFDocumentMeta
  ): Promise<void> {
    const summary = this.generateSummary(annotations, docMeta)
    
    const markdown = this.generateMarkdownSummary(annotations, summary, docMeta)
    
    const blob = new Blob([markdown], { type: 'text/markdown' })
    const filename = `annotation_summary_${Date.now()}.md`
    downloadFile(blob, filename)
  }

  generateSummary(
    annotations: Annotation[],
    docMeta?: PDFDocumentMeta
  ): ExportSummary {
    const byType: Record<string, number> = {}
    const byPage: Record<number, number> = {}

    annotations.forEach((ann) => {
      byType[ann.type] = (byType[ann.type] || 0) + 1
      byPage[ann.pageIndex] = (byPage[ann.pageIndex] || 0) + 1
    })

    return {
      totalAnnotations: annotations.length,
      byType,
      byPage,
      exportDate: new Date().toISOString(),
      documentTitle: docMeta?.title,
    }
  }

  private generateMarkdownSummary(
    annotations: Annotation[],
    summary: ExportSummary,
    docMeta?: PDFDocumentMeta
  ): string {
    const lines: string[] = []

    lines.push('# 批注摘要')
    lines.push('')
    lines.push(`**导出时间**: ${formatDate(Date.now())}`)
    if (docMeta) {
      lines.push(`**文档**: ${docMeta.title}`)
      lines.push(`**总页数**: ${docMeta.pageCount}`)
    }
    lines.push(`**批注总数**: ${summary.totalAnnotations}`)
    lines.push('')

    lines.push('## 按类型统计')
    lines.push('')
    lines.push('| 类型 | 数量 |')
    lines.push('|------|------|')
    Object.entries(summary.byType)
      .sort(([, a], [, b]) => b - a)
      .forEach(([type, count]) => {
        lines.push(`| ${this.getTypeName(type)} | ${count} |`)
      })
    lines.push('')

    lines.push('## 按页面统计')
    lines.push('')
    lines.push('| 页码 | 批注数 |')
    lines.push('|------|--------|')
    Object.entries(summary.byPage)
      .sort(([a], [b]) => Number(a) - Number(b))
      .forEach(([page, count]) => {
        lines.push(`| 第 ${Number(page) + 1} 页 | ${count} |`)
      })
    lines.push('')

    lines.push('## 详细批注列表')
    lines.push('')

    const sortedAnnotations = [...annotations].sort((a, b) => {
      if (a.pageIndex !== b.pageIndex) return a.pageIndex - b.pageIndex
      return a.createdAt - b.createdAt
    })

    let currentPage = -1
    sortedAnnotations.forEach((ann) => {
      if (ann.pageIndex !== currentPage) {
        currentPage = ann.pageIndex
        lines.push('')
        lines.push(`### 第 ${currentPage + 1} 页`)
        lines.push('')
      }

      lines.push(`#### ${this.getTypeName(ann.type)} (${formatDate(ann.createdAt)})`)
      lines.push('')
      lines.push(`- **颜色**: ${ann.color}`)

      if ('text' in ann && ann.text) {
        lines.push(`- **选中文本**: ${ann.text}`)
      }
      if ('content' in ann && ann.content) {
        lines.push(`- **内容**: ${ann.content}`)
      }
      if ('label' in ann && ann.label) {
        lines.push(`- **标签**: ${ann.label}`)
      }
      if (ann.comment) {
        lines.push(`- **评论**: ${ann.comment}`)
      }

      lines.push('')
    })

    return lines.join('\n')
  }

  private getTypeName(type: string): string {
    const names: Record<string, string> = {
      highlight: '高亮',
      underline: '下划线',
      strikeout: '删除线',
      'text-selection': '文本选择',
      note: '便签',
      textbox: '文本框',
      stamp: '图章',
      drawing: '手绘',
      shape: '形状',
    }
    return names[type] || type
  }

  async exportToPDF(
    annotations: Annotation[],
    pdfBuffer: ArrayBuffer,
    docMeta?: PDFDocumentMeta
  ): Promise<void> {
    console.warn('导出带批注的 PDF 需要后端支持或更复杂的前端实现')
    console.warn('当前使用 JSON 导出作为替代方案')
    await this.exportToJSON(annotations, {}, docMeta)
  }

  async importFromJSON(jsonString: string): Promise<Annotation[]> {
    try {
      const data = JSON.parse(jsonString)
      if (!data.annotations || !Array.isArray(data.annotations)) {
        throw new Error('无效的批注文件格式')
      }
      return data.annotations as Annotation[]
    } catch (error) {
      throw new Error(`导入失败: ${error instanceof Error ? error.message : '未知错误'}`)
    }
  }
}

export const annotationExporter = new AnnotationExporter()
