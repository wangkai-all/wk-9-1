import React, { useState } from 'react'
import {
  Highlighter,
  Underline,
  Strikethrough,
  MessageSquare,
  Type,
  Stamp,
  Pencil,
  Shapes,
  MousePointer2,
  Hand,
  ZoomIn,
  ZoomOut,
  ZoomOut as ZoomActual,
  AlignHorizontalJustifyStart,
  AlignHorizontalDistributeCenter,
  Columns2,
  Sun,
  Moon,
  Menu,
  Search,
  Bookmark,
  List,
  FileText,
  Download,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Square,
  Circle,
  Minus,
  ArrowRight,
  Upload,
  FileOutput,
  FileJson,
  ListTodo,
} from 'lucide-react'
import { useAppStore } from '@/store'
import { annotationModel } from '@/core/annotation'
import { annotationExporter } from '@/export'
import { pdfDocument } from '@/core/pdf'
import { DEFAULT_COLORS, DEFAULT_LINE_WIDTHS } from '@/utils'
import type { AnnotationType, ShapeType } from '@/types'
import { toolManager } from '@/tools'

interface ToolbarProps {
  onFileUpload: (file: File) => void
  onExportPDF: () => void
}

const Toolbar: React.FC<ToolbarProps> = ({ onFileUpload, onExportPDF }) => {
  const {
    darkMode,
    viewMode,
    zoom,
    currentPage,
    totalPages,
    activeTool,
    activeColor,
    activeLineWidth,
    showSidebar,
    toggleDarkMode,
    setViewMode,
    setActiveTool,
    setActiveColor,
    setActiveLineWidth,
    zoomIn,
    zoomOut,
    resetZoom,
    setFitMode,
    goToPrevPage,
    goToNextPage,
    setCurrentPage,
    toggleSidebar,
    setSidebarTab,
  } = useAppStore()

  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showLineWidthPicker, setShowLineWidthPicker] = useState(false)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const [showShapeMenu, setShowShapeMenu] = useState(false)
  const [showStampMenu, setShowStampMenu] = useState(false)

  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file && file.type === 'application/pdf') {
      onFileUpload(file)
    }
  }

  const handleExportJSON = async () => {
    const annotations = annotationModel.getAll()
    const docState = pdfDocument.getState()
    const docMeta = docState.doc
      ? {
          hash: docState.hash,
          title: docState.title,
          pageCount: docState.pageCount,
          fileSize: docState.file?.size || 0,
          addedAt: Date.now(),
          lastOpenedAt: Date.now(),
        }
      : undefined
    await annotationExporter.exportToJSON(annotations, {}, docMeta)
    setShowExportMenu(false)
  }

  const handleExportSummary = async () => {
    const annotations = annotationModel.getAll()
    const docState = pdfDocument.getState()
    const docMeta = docState.doc
      ? {
          hash: docState.hash,
          title: docState.title,
          pageCount: docState.pageCount,
          fileSize: docState.file?.size || 0,
          addedAt: Date.now(),
          lastOpenedAt: Date.now(),
        }
      : undefined
    await annotationExporter.exportSummary(annotations, docMeta)
    setShowExportMenu(false)
  }

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const text = await file.text()
      try {
        const annotations = await annotationExporter.importFromJSON(text)
        annotationModel.load(annotations)
      } catch (error) {
        alert('导入失败: ' + (error as Error).message)
      }
    }
  }

  const handleClearAnnotations = () => {
    if (confirm('确定要删除所有批注吗？')) {
      annotationModel.clear()
    }
  }

  const handleShapeSelect = (shapeType: ShapeType) => {
    toolManager.getShapeTool()?.setShapeType(shapeType)
    setActiveTool('shape')
    setShowShapeMenu(false)
  }

  const handleStampSelect = (label: string) => {
    toolManager.getStampTool()?.setLabel(label)
    setActiveTool('stamp')
    setShowStampMenu(false)
  }

  const tools = [
    { type: 'select' as const, icon: MousePointer2, label: '选择' },
    { type: 'pan' as const, icon: Hand, label: '平移' },
    { type: 'highlight' as const, icon: Highlighter, label: '高亮' },
    { type: 'underline' as const, icon: Underline, label: '下划线' },
    { type: 'strikeout' as const, icon: Strikethrough, label: '删除线' },
    { type: 'note' as const, icon: MessageSquare, label: '便签' },
    { type: 'textbox' as const, icon: Type, label: '文本框' },
  ]

  const viewModes = [
    { mode: 'single' as const, icon: AlignHorizontalJustifyStart, label: '单页' },
    { mode: 'continuous' as const, icon: AlignHorizontalDistributeCenter, label: '连续' },
    { mode: 'double' as const, icon: Columns2, label: '双页' },
  ]

  const shapes = [
    { type: 'rectangle' as const, icon: Square, label: '矩形' },
    { type: 'circle' as const, icon: Circle, label: '圆形' },
    { type: 'line' as const, icon: Minus, label: '直线' },
    { type: 'arrow' as const, icon: ArrowRight, label: '箭头' },
  ]

  const stamps = ['APPROVED', 'REJECTED', 'DRAFT', 'FINAL', 'URGENT', 'CONFIDENTIAL']

  return (
    <div className="h-14 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center px-4 gap-2">
      <button
        onClick={toggleSidebar}
        className="toolbar-btn"
        title="侧边栏"
      >
        <Menu size={20} />
      </button>

      <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        className="hidden"
        onChange={handleFileChange}
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        className="toolbar-btn"
        title="打开 PDF"
      >
        <Upload size={20} />
      </button>

      <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      {tools.map(({ type, icon: Icon, label }) => (
        <button
          key={type}
          onClick={() => setActiveTool(type)}
          className={`toolbar-btn ${activeTool === type ? 'active' : ''}`}
          title={label}
        >
          <Icon size={20} />
        </button>
      ))}

      <div className="relative">
        <button
          onClick={() => {
            setActiveTool('drawing')
            setShowShapeMenu(false)
            setShowStampMenu(false)
          }}
          className={`toolbar-btn ${activeTool === 'drawing' ? 'active' : ''}`}
          title="手绘"
        >
          <Pencil size={20} />
        </button>
      </div>

      <div className="relative">
        <button
          onClick={() => {
            setShowShapeMenu(!showShapeMenu)
            setShowStampMenu(false)
          }}
          className={`toolbar-btn ${activeTool === 'shape' ? 'active' : ''}`}
          title="形状"
        >
          <Shapes size={20} />
        </button>
        {showShapeMenu && (
          <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg z-50 animate-fadeIn">
            <div className="p-2 min-w-[120px]">
              <span className="text-xs text-gray-500 dark:text-gray-400 px-2 py-1">形状</span>
            </div>
            {shapes.map(({ type, icon: Icon, label }) => (
              <button
                key={type}
                onClick={(e) => {
                  e.stopPropagation()
                  handleShapeSelect(type)
                }}
                className="w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
              >
                <Icon size={16} />
                <span>{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="relative">
        <button
          onClick={() => {
            setShowStampMenu(!showStampMenu)
            setShowShapeMenu(false)
          }}
          className={`toolbar-btn ${activeTool === 'stamp' ? 'active' : ''}`}
          title="图章"
        >
          <Stamp size={20} />
        </button>
        {showStampMenu && (
          <div className="absolute top-full left-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg z-50 animate-fadeIn">
            <div className="p-2 min-w-[140px]">
              <span className="text-xs text-gray-500 dark:text-gray-400 px-2 py-1">图章</span>
            </div>
            {stamps.map((label) => (
              <button
                key={label}
                onClick={(e) => {
                  e.stopPropagation()
                  handleStampSelect(label)
                }}
                className="w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                <span className="font-bold text-sm">{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <div className="relative">
        <button
          onClick={() => setShowColorPicker(!showColorPicker)}
          className="toolbar-btn flex items-center gap-1"
          title="颜色"
        >
          <div
            className="w-5 h-5 rounded-full border-2 border-gray-300 dark:border-gray-600"
            style={{ backgroundColor: activeColor }}
          />
        </button>
        {showColorPicker && (
          <div className="absolute top-full left-0 mt-1 p-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg z-50 animate-fadeIn">
            <div className="grid grid-cols-5 gap-1">
              {DEFAULT_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => {
                    setActiveColor(color)
                    setShowColorPicker(false)
                  }}
                  className={`color-swatch ${activeColor === color ? 'active' : ''}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="relative">
        <button
          onClick={() => setShowLineWidthPicker(!showLineWidthPicker)}
          className="toolbar-btn"
          title="线宽"
        >
          <div className="flex items-center gap-0.5">
            {DEFAULT_LINE_WIDTHS.map((w, i) => (
              <div
                key={w}
                className="bg-gray-800 dark:bg-white rounded-full"
                style={{ width: 3, height: 16, opacity: activeLineWidth === w ? 1 : 0.3 }}
              />
            ))}
          </div>
        </button>
        {showLineWidthPicker && (
          <div className="absolute top-full left-0 mt-1 p-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg z-50 animate-fadeIn">
            <div className="flex flex-col gap-1">
              {DEFAULT_LINE_WIDTHS.map((width) => (
                <button
                  key={width}
                  onClick={() => {
                    setActiveLineWidth(width)
                    setShowLineWidthPicker(false)
                  }}
                  className="px-3 py-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded flex items-center gap-2"
                >
                  <div
                    className="bg-gray-800 dark:bg-white rounded-full"
                    style={{ width: width + 2, height: width + 2 }}
                  />
                  <span className="text-sm">{width}px</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <button onClick={zoomOut} className="toolbar-btn" title="缩小">
        <ZoomOut size={20} />
      </button>
      <span className="text-sm min-w-[60px] text-center">
        {Math.round(zoom * 100)}%
      </span>
      <button onClick={zoomIn} className="toolbar-btn" title="放大">
        <ZoomIn size={20} />
      </button>
      <button
        onClick={() => setFitMode('width')}
        className="toolbar-btn"
        title="适应宽度"
      >
        <ZoomActual size={20} />
      </button>

      <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      {viewModes.map(({ mode, icon: Icon, label }) => (
        <button
          key={mode}
          onClick={() => setViewMode(mode)}
          className={`toolbar-btn ${viewMode === mode ? 'active' : ''}`}
          title={label}
        >
          <Icon size={20} />
        </button>
      ))}

      <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <button
        onClick={goToPrevPage}
        className="toolbar-btn"
        disabled={currentPage === 0}
        title="上一页"
      >
        <ChevronLeft size={20} />
      </button>
      <span className="text-sm min-w-[80px] text-center">
        {currentPage + 1} / {totalPages || 1}
      </span>
      <button
        onClick={goToNextPage}
        className="toolbar-btn"
        disabled={currentPage >= totalPages - 1 || totalPages === 0}
        title="下一页"
      >
        <ChevronRight size={20} />
      </button>

      <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <button
        onClick={() => setSidebarTab('thumbnails')}
        className="toolbar-btn"
        title="缩略图"
      >
        <FileText size={20} />
      </button>
      <button
        onClick={() => setSidebarTab('outline')}
        className="toolbar-btn"
        title="大纲"
      >
        <List size={20} />
      </button>
      <button
        onClick={() => setSidebarTab('annotations')}
        className="toolbar-btn"
        title="批注列表"
      >
        <MessageSquare size={20} />
      </button>
      <button
        onClick={() => setSidebarTab('bookmarks')}
        className="toolbar-btn"
        title="书签"
      >
        <Bookmark size={20} />
      </button>

      <div className="h-6 w-px bg-gray-300 dark:bg-gray-600 mx-1" />

      <div className="relative">
        <button
          onClick={() => setShowExportMenu(!showExportMenu)}
          className="toolbar-btn"
          title="导出"
        >
          <Download size={20} />
        </button>
        {showExportMenu && (
          <div className="absolute top-full right-0 mt-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded shadow-lg z-50 animate-fadeIn min-w-[160px]">
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleExportJSON()
              }}
              className="w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
            >
              <FileJson size={16} />
              <span>导出批注 JSON</span>
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                handleExportSummary()
              }}
              className="w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
            >
              <FileOutput size={16} />
              <span>导出批注摘要</span>
            </button>
            <label className="w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2 cursor-pointer">
              <ListTodo size={16} />
              <span>导入批注 JSON</span>
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImportJSON}
              />
            </label>
            <div className="border-t border-gray-200 dark:border-gray-700 my-1" />
            <button
              onClick={(e) => {
                e.stopPropagation()
                onExportPDF()
              }}
              className="w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700 flex items-center gap-2"
            >
              <FileOutput size={16} />
              <span>导出带批注 PDF</span>
            </button>
          </div>
        )}
      </div>

      <button
        onClick={handleClearAnnotations}
        className="toolbar-btn text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30"
        title="清除所有批注"
      >
        <Trash2 size={20} />
      </button>

      <div className="flex-1" />

      <button
        onClick={toggleDarkMode}
        className="toolbar-btn"
        title={darkMode ? '日间模式' : '夜间模式'}
      >
        {darkMode ? <Sun size={20} /> : <Moon size={20} />}
      </button>
    </div>
  )
}

export default Toolbar
