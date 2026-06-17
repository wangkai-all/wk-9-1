import { openDB, DBSchema, IDBPDatabase } from 'idb'
import type { Annotation, Bookmark, ReadingProgress, PDFDocumentMeta, FormField } from '@/types'

interface PDFAnnotatorDB extends DBSchema {
  documents: {
    key: string
    value: PDFDocumentMeta
    indexes: { 'by-hash': string; 'by-last-opened': number }
  }
  annotations: {
    key: string
    value: Annotation
    indexes: { 'by-doc': string; 'by-page': [string, number]; 'by-type': [string, string] }
  }
  bookmarks: {
    key: string
    value: Bookmark
    indexes: { 'by-doc': string }
  }
  progress: {
    key: string
    value: ReadingProgress
    indexes: { 'by-doc': string }
  }
  formFields: {
    key: string
    value: FormField
    indexes: { 'by-doc': string; 'by-page': [string, number] }
  }
}

const DB_NAME = 'pdf-annotator-db'
const DB_VERSION = 1

export class IDBStore {
  private db: IDBPDatabase<PDFAnnotatorDB> | null = null
  private currentDocHash: string = ''

  async init(): Promise<void> {
    if (this.db) return

    this.db = await openDB<PDFAnnotatorDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('documents')) {
          const docStore = db.createObjectStore('documents', { keyPath: 'hash' })
          docStore.createIndex('by-hash', 'hash', { unique: true })
          docStore.createIndex('by-last-opened', 'lastOpenedAt')
        }

        if (!db.objectStoreNames.contains('annotations')) {
          const annStore = db.createObjectStore('annotations', { keyPath: 'id' })
          annStore.createIndex('by-doc', 'docHash')
          annStore.createIndex('by-page', ['docHash', 'pageIndex'])
          annStore.createIndex('by-type', ['docHash', 'type'])
        }

        if (!db.objectStoreNames.contains('bookmarks')) {
          const bmStore = db.createObjectStore('bookmarks', { keyPath: 'id' })
          bmStore.createIndex('by-doc', 'docHash')
        }

        if (!db.objectStoreNames.contains('progress')) {
          const progStore = db.createObjectStore('progress', { keyPath: 'pdfHash' })
          progStore.createIndex('by-doc', 'pdfHash', { unique: true })
        }

        if (!db.objectStoreNames.contains('formFields')) {
          const ffStore = db.createObjectStore('formFields', { keyPath: 'id' })
          ffStore.createIndex('by-doc', 'docHash')
          ffStore.createIndex('by-page', ['docHash', 'pageIndex'])
        }
      },
    })
  }

  setCurrentDoc(hash: string): void {
    this.currentDocHash = hash
  }

  getCurrentDocHash(): string {
    return this.currentDocHash
  }

  async ensureInitialized(): Promise<void> {
    if (!this.db) {
      await this.init()
    }
  }

  async saveDocument(doc: PDFDocumentMeta): Promise<void> {
    await this.ensureInitialized()
    await this.db!.put('documents', doc)
  }

  async getDocument(hash: string): Promise<PDFDocumentMeta | undefined> {
    await this.ensureInitialized()
    return this.db!.get('documents', hash)
  }

  async getAllDocuments(): Promise<PDFDocumentMeta[]> {
    await this.ensureInitialized()
    return this.db!.getAllFromIndex('documents', 'by-last-opened', undefined, 'prev' as any)
  }

  async deleteDocument(hash: string): Promise<void> {
    await this.ensureInitialized()
    
    const tx = this.db!.transaction(['documents', 'annotations', 'bookmarks', 'progress', 'formFields'], 'readwrite')
    
    await Promise.all([
      tx.objectStore('documents').delete(hash),
      tx.objectStore('annotations').delete(IDBKeyRange.bound([hash], [hash, []])),
      tx.objectStore('bookmarks').delete(IDBKeyRange.bound([hash], [hash, []])),
      tx.objectStore('progress').delete(hash),
      tx.objectStore('formFields').delete(IDBKeyRange.bound([hash], [hash, []])),
      tx.done,
    ])
  }

  async saveAnnotation(annotation: Annotation): Promise<void> {
    await this.ensureInitialized()
    const data = { ...annotation, docHash: this.currentDocHash } as any
    await this.db!.put('annotations', data)
  }

  async saveAnnotations(docHash: string, annotations: Annotation[]): Promise<void> {
    await this.ensureInitialized()
    this.currentDocHash = docHash
    const tx = this.db!.transaction('annotations', 'readwrite')
    await Promise.all(
      annotations.map((ann) =>
        tx.store.put({ ...ann, docHash } as any)
      )
    )
    await tx.done
  }

  async getAnnotations(docHash?: string): Promise<Annotation[]> {
    await this.ensureInitialized()
    const hash = docHash || this.currentDocHash
    const results = await this.db!.getAllFromIndex(
      'annotations',
      'by-doc',
      IDBKeyRange.only(hash)
    )
    return results.map((r) => {
      const { docHash: _, ...rest } = r as any
      return rest
    })
  }

  async getAnnotationsByPage(pageIndex: number): Promise<Annotation[]> {
    await this.ensureInitialized()
    const results = await this.db!.getAllFromIndex(
      'annotations',
      'by-page',
      IDBKeyRange.only([this.currentDocHash, pageIndex])
    )
    return results.map((r) => {
      const { docHash, ...rest } = r as any
      return rest
    })
  }

  async deleteAnnotation(id: string): Promise<void> {
    await this.ensureInitialized()
    await this.db!.delete('annotations', id)
  }

  async clearAnnotations(): Promise<void> {
    await this.ensureInitialized()
    const tx = this.db!.transaction('annotations', 'readwrite')
    const range = IDBKeyRange.bound([this.currentDocHash], [this.currentDocHash, []])
    let cursor = await tx.store.openCursor(range)
    while (cursor) {
      cursor.delete()
      cursor = await cursor.continue()
    }
    await tx.done
  }

  async saveBookmark(bookmark: Bookmark): Promise<void> {
    await this.ensureInitialized()
    const data = { ...bookmark, docHash: this.currentDocHash } as any
    await this.db!.put('bookmarks', data)
  }

  async saveBookmarks(docHash: string, bookmarks: Bookmark[]): Promise<void> {
    await this.ensureInitialized()
    this.currentDocHash = docHash
    const tx = this.db!.transaction('bookmarks', 'readwrite')
    await Promise.all(
      bookmarks.map((bm) =>
        tx.store.put({ ...bm, docHash } as any)
      )
    )
    await tx.done
  }

  async getBookmarks(docHash?: string): Promise<Bookmark[]> {
    await this.ensureInitialized()
    const hash = docHash || this.currentDocHash
    const results = await this.db!.getAllFromIndex(
      'bookmarks',
      'by-doc',
      IDBKeyRange.only(hash)
    )
    return results.map((r) => {
      const { docHash: _, ...rest } = r as any
      return rest
    })
  }

  async deleteBookmark(id: string): Promise<void> {
    await this.ensureInitialized()
    await this.db!.delete('bookmarks', id)
  }

  async saveProgress(pdfHash: string, progress: Omit<ReadingProgress, 'pdfHash'>): Promise<void> {
    await this.ensureInitialized()
    const data: ReadingProgress = {
      ...progress,
      pdfHash,
      lastReadAt: progress.timestamp || Date.now(),
    }
    await this.db!.put('progress', data)
  }

  async getProgress(pdfHash: string): Promise<ReadingProgress | undefined> {
    await this.ensureInitialized()
    return this.db!.get('progress', pdfHash)
  }

  async saveFormField(field: FormField): Promise<void> {
    await this.ensureInitialized()
    const data = { ...field, docHash: this.currentDocHash } as any
    await this.db!.put('formFields', data)
  }

  async getFormFields(): Promise<FormField[]> {
    await this.ensureInitialized()
    const results = await this.db!.getAllFromIndex(
      'formFields',
      'by-doc',
      IDBKeyRange.only(this.currentDocHash)
    )
    return results.map((r) => {
      const { docHash, ...rest } = r as any
      return rest
    })
  }

  async getFormFieldsByPage(pageIndex: number): Promise<FormField[]> {
    await this.ensureInitialized()
    const results = await this.db!.getAllFromIndex(
      'formFields',
      'by-page',
      IDBKeyRange.only([this.currentDocHash, pageIndex])
    )
    return results.map((r) => {
      const { docHash, ...rest } = r as any
      return rest
    })
  }

  async deleteFormField(id: string): Promise<void> {
    await this.ensureInitialized()
    await this.db!.delete('formFields', id)
  }

  async close(): Promise<void> {
    if (this.db) {
      this.db.close()
      this.db = null
    }
  }
}

export const idbStore = new IDBStore()
