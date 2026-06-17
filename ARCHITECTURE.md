# PDF 阅读与批注器 - 架构设计文档

## 一、项目概述

纯前端 PDF 阅读与批注器，基于 PDF.js 实现，无后端依赖，所有数据（批注、书签、阅读进度）存储在 IndexedDB 中。

### 技术栈：
- **框架**: React 18 + TypeScript
- **构建工具**: Vite
- **PDF 渲染**: PDF.js v4.0.379
- **状态管理**: Zustand
- **数据持久化**: IndexedDB (idb 库)
- **样式**: Tailwind CSS
- **图标**: Lucide React

---

## 二、模块架构设计

### 2.1 架构总览

```
┌─────────────────────────────────────────────────────────┐
│                     UI 层 (components/)               │
│  Toolbar, Sidebar, PDFViewer, PDFPage,     │
│  SearchPanel, App                           │
├─────────────────────────────────────────────────────────┤
│                   状态管理层 (store/)               │
│  useAppStore (Zustand), idbStore (IndexedDB)│
├─────────────────────────────────────────────────────────┤
│                   工具系统层 (tools/)               │
│  ToolManager, BaseTool, 各批注工具              │
├─────────────────────────────────────────────────────────┤
│                   图层渲染层 (layers/)              │
│  AnnotationRenderer, TextLayer             │
├─────────────────────────────────────────────────────────┤
│                   核心模型层 (core/)                │
│  PDFDocument, AnnotationModel,           │
│  BookmarkModel, FormModel, TextSearch     │
├─────────────────────────────────────────────────────────┤
│                   导出模块 (export/)              │
│  AnnotationExport                      │
├─────────────────────────────────────────────────────────┤
│                   类型定义 (types/)               │
│  批注 Schema, 数据接口定义                 │
└─────────────────────────────────────────────────────────┘
```

---

## 三、核心模块说明

### 3.1 PDF 渲染与文档模型模块 (`src/core/pdf/`)

**文件**: `PDFDocument.ts`, `types.ts`

**职责**:
- 封装 PDF.js 的底层操作
- 文档加载、页面渲染、文本提取、大纲加载
- 提供统一的文档状态管理

**核心类**: `PDFDocument`

```typescript
class PDFDocument {
  // 文档生命周期
  async loadFromFile(file: File): Promise<void>
  async loadFromArrayBuffer(data: ArrayBuffer, filename: string): Promise<void>
  async destroy(): Promise<void>

  // 页面操作
  async getPage(pageIndex: number): Promise<PageData>
  async renderPageToCanvas(pageIndex: number, canvas: HTMLCanvasElement, options: RenderOptions): Promise<void>
  async getPageText(pageIndex: number): Promise<string>
  async getPageThumbnail(pageIndex: number, maxWidth?: number): Promise<string>

  // 文本搜索
  async findTextPositions(pageIndex: number, query: string): Promise<TextPosition[]>

  // 状态与事件
  getState(): PDFDocumentState
  subscribe(listener: (state: PDFDocumentState) => void): () => void
}
```

**设计模式**: Observer 观察者模式 - 文档状态变化时通知订阅者

---

### 3.2 文本层与搜索模块 (`src/core/text/`)

**文件**: `TextLayer.ts`

**职责**:
- 渲染 PDF 文本层（用于文本选择）
- 全文搜索功能
- 搜索结果高亮

**核心类**:

```typescript
class TextLayer {
  async render(pageData: PageData, container: HTMLElement, scale: number): Promise<void>
  destroy(): void
}

class TextSearch {
  async search(query: string, totalPages: number): Promise<SearchResult[]>
  highlightResults(results: SearchResult[], currentPage: number): void
  clearHighlights(): void
}
```

---

### 3.3 批注数据模型 (`src/core/annotation/`)

**文件**: `AnnotationModel.ts`

**职责**:
- 批注的增删改查
- 批注事件通知
- 批注查询（按页、按类型、按位置）

**核心类**: `AnnotationModel`

```typescript
class AnnotationModel {
  // 增删改查
  add(annotation: Annotation): Annotation
  update(id: string, updates: Partial<Annotation>): Annotation | null
  delete(id: string): boolean
  get(id: string): Annotation | undefined
  getAll(): Annotation[]
  getByPage(pageIndex: number): Annotation[]
  getByType(type: AnnotationType): Annotation[]
  load(annotations: Annotation[]): void
  clear(): void

  // 查询
  findAtPoint(pageIndex: number, point: Point): Annotation | null

  // 事件
  subscribe(listener: () => void): () => void
}
```

**设计模式**: Observer 观察者模式 - 批注变化时通知订阅者

---

### 3.4 批注图层渲染 (`src/layers/annotation-layer/`)

**文件**: `AnnotationRenderer.ts`

**职责**:
- 批注的可视化渲染
- 可扩展的渲染器注册机制

**核心类**: `AnnotationRenderer`

```typescript
class AnnotationRenderer {
  registerRenderer(type: string, renderer: Renderer): void
  render(annotation: Annotation, container: HTMLElement, context: RenderContext): HTMLElement | null
  renderAll(annotations: Annotation[], container: HTMLElement, context: RenderContext): HTMLElement[]

  // 临时绘制（绘制过程中的预览）
  renderTemporaryDrawing(points: Point[], color: string, lineWidth: number, scale: number): string
  renderTemporaryShape(shapeType: ShapeType, startPoint: Point, endPoint: Point, color: string, lineWidth: number, scale: number, fill?: boolean): string
}
```

**设计模式**: Strategy 策略模式 - 每种批注类型有独立的渲染策略
**设计模式**: Registry 注册模式 - 通过注册机制支持扩展新的批注类型渲染

---

### 3.5 批注工具系统 (`src/tools/`)

**文件**: `ToolManager.ts`, `base.ts`, `textMarkTools.ts`, `annotationTools.ts`, `drawingTools.ts`

**职责**:
- 统一管理批注工具的激活和事件分发
- 每种批注类型对应一个工具类

**核心类**:

```typescript
abstract class BaseTool {
  abstract type: ToolType
  abstract cursor: string
  onMouseDown?(e: MouseEvent, context: ToolContext): void
  onMouseMove?(e: MouseEvent, context: ToolContext): void
  onMouseUp?(e: MouseEvent, context: ToolContext): void
  onKeyDown?(e: KeyboardEvent, context: ToolContext): void
  activate(): void
  deactivate(): void
}

class ToolManager {
  registerTool(tool: BaseTool): void
  setActiveTool(type: ToolType): void
  getActiveTool(): BaseTool | null
}
```

**已实现工具**:
- `HighlightTool` - 文本高亮
- `UnderlineTool` - 下划线
- `StrikeoutTool` - 删除线
- `TextSelectionTool` - 文本选择批注
- `NoteTool` - 便签批注
- `TextBoxTool` - 文本框
- `StampTool` - 图章
- `DrawingTool` - 手绘画笔
- `ShapeTool` - 形状（矩形、圆形、直线、箭头）
- `SelectTool` - 选择/移动批注
- `PanTool` - 拖拽平移

**设计模式**: Strategy 策略模式 - 每种工具有独立的事件处理策略

---

### 3.6 书签与大纲模块 (`src/core/bookmark/`)

**文件**: `BookmarkModel.ts`

**职责**:
- 书签的增删改查
- 阅读进度记忆

**核心类**: `BookmarkModel`

```typescript
class BookmarkModel {
  add(pageIndex: number, label: string, position?: number): Bookmark
  update(id: string, updates: Partial<Bookmark>): Bookmark | null
  delete(id: string): boolean
  getByPage(pageIndex: number): Bookmark[]
  getAll(): Bookmark[]
  load(bookmarks: Bookmark[]): void
  clear(): void
  subscribe(listener: () => void): () => void
}
```

---

### 3.7 导出模块 (`src/export/`)

**文件**: `AnnotationExport.ts`

**职责**:
- 批注导出为 JSON
- 批注导出为 Markdown 摘要
- （占位）导出带批注的 PDF

**核心类**: `AnnotationExport`

```typescript
class AnnotationExport {
  exportToJSON(annotations: Annotation[]): string
  exportToMarkdown(annotations: Annotation[], documentTitle: string): string
  importFromJSON(json: string): Annotation[]
}
```

---

### 3.8 数据持久化层 (`src/store/`)

**文件**: `idb.ts`, `useAppStore.ts`

**职责**:
- IndexedDB 封装，存储批注、书签、阅读进度、表单数据
- UI 状态管理（Zustand）

**核心类**: `IDBStore`

```typescript
class IDBStore {
  // 批注
  async saveAnnotations(docHash: string, annotations: Annotation[]): Promise<void>
  async getAnnotations(docHash?: string): Promise<Annotation[]>

  // 书签
  async saveBookmarks(docHash: string, bookmarks: Bookmark[]): Promise<void>
  async getBookmarks(docHash?: string): Promise<Bookmark[]>

  // 阅读进度
  async saveProgress(pdfHash: string, progress: Omit<ReadingProgress, 'pdfHash'>): Promise<void>
  async getProgress(pdfHash: string): Promise<ReadingProgress | undefined>

  // 表单
  async saveFormFields(docHash: string, formFields: FormField[]): Promise<void>
  async getFormFields(docHash?: string): Promise<FormField[]>
}
```

**IndexedDB 数据库结构**:

| 存储对象 | 主键 | 索引 |
|---------|------|------|
| documents | hash | by-last-opened |
| annotations | id | by-doc-hash, by-page |
| bookmarks | id | by-doc-hash, by-page |
| progress | pdfHash | - |
| formFields | id | by-doc-hash, by-page |

---

## 四、批注 Schema 设计

### 4.1 基础批注接口 (`BaseAnnotation`)

所有批注类型都继承自此基础接口：

```typescript
export interface BaseAnnotation {
  id: string                    // 唯一标识符
  type: AnnotationType          // 批注类型
  pageIndex: number               // 页码（从0开始）
  color: string                 // 批注颜色（十六进制）
  createdAt: number               // 创建时间戳
  updatedAt: number               // 更新时间戳
  author?: string              // 作者（可选）
  comment?: string             // 批注评论（可选）
}
```

### 4.2 批注类型枚举

```typescript
export type AnnotationType =
  | 'highlight'        // 文本高亮
  | 'underline'      // 下划线
  | 'strikeout'    // 删除线
  | 'text-selection' // 文本选择批注
  | 'note'           // 便签
  | 'textbox'        // 文本框
  | 'stamp'          // 图章
  | 'drawing'        // 手绘画笔
  | 'shape'           // 形状
```

### 4.3 各类型批注 Schema

#### 4.3.1 文本标记类批注（highlight/underline/strikeout/text-selection）

```typescript
export interface TextMarkAnnotation extends BaseAnnotation {
  type: 'highlight' | 'underline' | 'strikeout' | 'text-selection'
  rects: Rect[]              // 选中的文本矩形区域（可能多个）
  text: string               // 选中的文本内容
}
```

#### 4.3.2 便签批注

```typescript
export interface NoteAnnotation extends BaseAnnotation {
  type: 'note'
  position: Point             // 便签位置
  content: string          // 便签内容
  icon?: 'note' | 'comment' | 'help' | 'insert' | 'key' | 'newparagraph' | 'paragraph'
}
```

#### 4.3.3 文本框批注

```typescript
export interface TextBoxAnnotation extends BaseAnnotation {
  type: 'textbox'
  position: Point            // 文本框位置
  content: string         // 文本内容
  fontSize?: number       // 字体大小
}
```

#### 4.3.4 图章批注

```typescript
export interface StampAnnotation extends BaseAnnotation {
  type: 'stamp'
  position: Point           // 图章位置
  stampType: StampType  // 图章类型
}

export type StampType =
  | 'APPROVED'
  | 'REJECTED'
  | 'DRAFT'
  | 'FINAL'
  | 'URGENT'
  | 'CONFIDENTIAL'
```

#### 4.3.5 手绘画笔批注

```typescript
export interface DrawingAnnotation extends BaseAnnotation {
  type: 'drawing'
  paths: Point[][]     // 绘制路径（多条路径，每条路径是点集合）
  lineWidth: number    // 线宽
}
```

#### 4.3.6 形状批注

```typescript
export interface ShapeAnnotation extends BaseAnnotation {
  type: 'shape'
  shapeType: ShapeType
  startPoint: Point     // 起始点
  endPoint: Point      // 结束点
  lineWidth: number   // 线宽
  fill?: boolean      // 是否填充
}

export type ShapeType = 'rectangle' | 'circle' | 'line' | 'arrow'
```

### 4.4 辅助类型

```typescript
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
```

---

## 五、新增批注类型的扩展点

### 5.1 扩展步骤（共8步）

假设要新增一个新的批注类型，例如 `'signature'`（签名批注）：

#### 步骤1：在类型定义 (`src/types/index.ts`

1. 在 `AnnotationType` 联合类型中添加新类型

```typescript
export type AnnotationType =
  | 'highlight' | 'underline' | ... | 'signature'  // 新增
```

2. 定义新的批注接口，继承 `BaseAnnotation`

```typescript
export interface SignatureAnnotation extends BaseAnnotation {
  type: 'signature'
  position: Point
  signatureData: string    // 签名图片的 base64 数据
  width: number
  height: number
}
```

3. 在 `Annotation` 联合类型中添加新类型

```typescript
export type Annotation =
  | TextMarkAnnotation
  | NoteAnnotation
  | ...
  | SignatureAnnotation  // 新增
```

#### 步骤2：在批注模型中添加创建方法（可选）

在 `src/core/annotation/AnnotationModel.ts 中：

```typescript
class AnnotationModel {
  // 新增方法
  addSignature(
    pageIndex: number,
    position: Point,
    signatureData: string,
    width: number,
    height: number,
    color: string,
    comment?: string
  ): SignatureAnnotation {
    const annotation: SignatureAnnotation = {
      id: generateId(),
      type: 'signature',
      pageIndex,
      position,
      signatureData,
      width,
      height,
      color,
      comment,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }
    return this.add(annotation)
  }
}
```

#### 步骤3：创建工具类 (`src/tools/signatureTool.ts

```typescript
import { BaseTool, ToolContext } from './base'

export class SignatureTool extends BaseTool {
  type = 'signature' as AnnotationType
  cursor = 'crosshair'

  onMouseDown(e: MouseEvent, context: ToolContext) {
    // 实现签名绘制逻辑
  }

  onMouseMove(e: MouseEvent, context: ToolContext) {
    // 实现签名绘制过程中的预览
  }

  onMouseUp(e: MouseEvent, context: ToolContext) {
    // 完成签名，调用 annotationModel.addSignature(...)
  }
}
```

#### 步骤4：在 `ToolManager` 中注册新工具

在 `src/tools/ToolManager.ts` 构造函数中：

```typescript
import { SignatureTool } from './signatureTool'

export class ToolManager {
  constructor() {
    this.registerTool(new HighlightTool())
    // ... 其他工具
    this.registerTool(new SignatureTool())  // 新增
  }
}
```

#### 步骤5：创建渲染器

在 `src/layers/annotation-layer/AnnotationRenderer.ts` 构造函数中注册：

```typescript
class AnnotationRenderer {
  constructor() {
    this.registerRenderer('highlight', this.renderHighlight.bind(this))
    // ... 其他渲染器
    this.registerRenderer('signature', this.renderSignature.bind(this))  // 新增
  }

  private renderSignature(
    annotation: SignatureAnnotation,
    container: HTMLElement,
    context: RenderContext
  ): HTMLElement {
    // 实现签名的渲染逻辑
    const img = document.createElement('img')
    img.src = annotation.signatureData
    // 设置位置、大小等
    return img
  }
}
```

#### 步骤6：在工具栏中添加工具按钮

在 `src/components/Toolbar.tsx` 中：

```typescript
// 在工具列表中添加
const tools = [
  { type: 'select', icon: MousePointer2, label: '选择' },
  // ... 其他工具
  { type: 'signature', icon: PenTool, label: '签名' },  // 新增
]
```

#### 步骤7：在批注列表中添加类型名称

在 `src/export/AnnotationExport.ts` 中：

```typescript
private getTypeName(type: AnnotationType): string {
  const names: Record<AnnotationType, string> = {
    highlight: '高亮',
    // ... 其他类型
    signature: '签名',  // 新增
  }
  return names[type] || type
}
```

#### 步骤8：在侧边栏批注筛选中添加类型

在 `src/components/Sidebar.tsx 中：

```typescript
const filterTypes = [
  { value: 'all', label: '全部类型' },
  { value: 'highlight', label: '高亮' },
  // ... 其他类型
  { value: 'signature', label: '签名' },  // 新增
]
```

### 5.2 扩展点总结

| 扩展点 | 文件位置 | 说明 |
|--------|----------|------|
| 类型定义 | `src/types/index.ts | 添加新类型定义和类型联合 |
| 模型方法 | `src/core/annotation/AnnotationModel.ts` | （可选）添加便捷创建方法 |
| 工具实现 | `src/tools/xxxTool.ts | 创建新工具类 |
| 工具注册 | `src/tools/ToolManager.ts` | 注册新工具 |
| 渲染器 | `src/layers/annotation-layer/AnnotationRenderer.ts` | 注册新渲染器 |
| UI 按钮 | `src/components/Toolbar.tsx` | 添加工具按钮 |
| 导出名称 | `src/export/AnnotationExport.ts` | 添加类型名称映射 |
| 筛选列表 | `src/components/Sidebar.tsx` | 添加到筛选类型 |

---

## 六、关键技术实现

### 6.1 阅读模式实现

**三种视图模式**:

1. **单页模式 (single)
   - 一次只显示一页
   - 使用翻页按钮或键盘左右键翻页

2. **连续模式 (continuous)
   - 所有页面垂直排列
   - 滚动浏览

3. **双页模式 (double)
   - 两页并排显示
   - 适用于宽屏阅读

**实现方式**:
```typescript
// 在 PDFViewer.tsx 中根据 viewMode 渲染不同的布局
```

### 6.2 夜间模式实现

使用 CSS filter 实现 PDF 页面的夜间模式：

```css
.dark .pdf-page {
  filter: invert(1) hue-rotate(180deg);
}

.dark .pdf-page canvas {
  filter: invert(1) hue-rotate(180deg);
}
```

### 6.3 文本选择加批注

```typescript
// 监听 selectionchange 事件
document.addEventListener('selectionchange', () => {
  const selection = window.getSelection()
  if (selection && selection.rangeCount > 0) {
    const range = selection.getRangeAt(0)
    // 获取选中文本和位置
    // 创建文本标记批注
  }
})
```

### 6.4 阅读进度记忆

```typescript
// 防抖保存阅读进度（1秒防抖）
useEffect(() => {
  const timer = setTimeout(() => {
    idbStore.saveProgress(docHash, {
      pageIndex: currentPage,
      zoom: zoom,
      viewMode: viewMode,
      timestamp: Date.now(),
      lastReadAt: Date.now(),
    })
  }, 1000)
  return () => clearTimeout(timer)
}, [currentPage, zoom, viewMode])
```

### 6.5 临时绘制预览

在绘制过程中，使用独立的 SVG 层显示实时预览，绘制完成后再创建正式批注：

```typescript
// 临时层 -> 绘制预览 -> 鼠标松开 -> 创建批注 -> 清除临时层 -> 渲染正式批注
```

---

## 七、数据流

### 7.1 批注创建数据流

```
用户操作
    ↓
ToolManager 分发事件
    ↓
具体 Tool 处理
    ↓
创建 Annotation 数据
    ↓
AnnotationModel.add()
    ↓
触发 change 事件
    ↓
订阅者（App.tsx）
    ↓
idbStore.saveAnnotations()
    ↓
IndexedDB 持久化
    ↓
PDFPage 重新渲染批注层
```

### 7.2 批注更新数据流

```
用户点击批注
    ↓
PDFPage 捕获点击事件
    ↓
AnnotationModel.findAtPoint()
    ↓
找到批注
    ↓
弹出编辑面板
    ↓
用户修改颜色/评论
    ↓
AnnotationModel.update()
    ↓
触发 change 事件
    ↓
idbStore.saveAnnotations()
    ↓
PDFPage 重新渲染
```

---

## 八、性能优化

1. **PDF 页面缓存**: 页面渲染结果缓存，避免重复渲染
2. **懒加载**: 只渲染可视区域内的页面
3. **虚拟滚动**: 连续模式下使用虚拟滚动
4. **防抖**: 阅读进度保存使用防抖
5. **节流**: 滚动事件使用节流
6. **Web Worker**: PDF.js 使用 Web Worker 解析 PDF

---

## 九、安全考虑

1. **XSS 防护**: 所有用户输入的批注内容在渲染前进行转义
2. **CSP**: 配置内容安全策略
3. **COOP/COEP**: 配置跨域隔离策略以支持 PDF.js
4. **数据加密**: 敏感数据可考虑加密存储在 IndexedDB

---

## 十、未来扩展方向

1. **实时协作**: 使用 WebRTC 实现多人实时批注
2. **云同步**: 支持同步到云端存储
3. **AI 辅助**: AI 自动摘要、AI 翻译
4. **高级导出**: 使用 pdf-lib 实现真正的带批注 PDF 导出
5. **表单填写**: 完善表单域填写和导出
6. **手写识别**: 手写批注转文字
7. **语音批注**: 支持语音录制和播放

---

## 十一、项目文件结构

```
src/
├── types/
│   └── index.ts              # 类型定义
├── core/
│   ├── pdf/
│   │   ├── PDFDocument.ts    # PDF 文档模型
│   │   └── types.ts           # PDF 相关类型
│   ├── text/
│   │   └── TextLayer.ts         # 文本层
│   │   └── TextSearch.ts      # 文本搜索
│   ├── annotation/
│   │   └── AnnotationModel.ts  # 批注数据模型
│   ├── bookmark/
│   │   └── BookmarkModel.ts  # 书签模型
│   └── form/
│       └── FormModel.ts       # 表单模型
├── layers/
│   └── annotation-layer/
│       └── AnnotationRenderer.ts  # 批注渲染器
├── tools/
│   ├── base.ts                # 工具基类
│   ├── ToolManager.ts           # 工具管理器
│   ├── textMarkTools.ts       # 文本标记工具
│   ├── annotationTools.ts     # 批注工具
│   └── drawingTools.ts        # 绘图工具
├── store/
│   ├── idb.ts                 # IndexedDB 封装
│   └── useAppStore.ts        # Zustand 状态管理
├── export/
│   └── AnnotationExport.ts    # 导出模块
├── components/
│   ├── App.tsx                # 主应用
│   ├── Toolbar.tsx             # 工具栏
│   ├── Sidebar.tsx             # 侧边栏
│   ├── PDFViewer.tsx           # 阅读器视图
│   ├── PDFPage.tsx             # 单页组件
│   └── SearchPanel.tsx       # 搜索面板
├── utils/
│   └── index.ts              # 工具函数
├── main.tsx                   # 入口文件
└── index.css                  # 全局样式
```

---

## 十二、构建与运行

### 安装依赖
```bash
npm install
```

### 开发模式
```bash
npm run dev
```

### 生产构建
```bash
npm run build
```

### 预览构建结果
```bash
npm run preview
```

---

**文档版本**: v1.0
**最后更新**: 2025-07-01
