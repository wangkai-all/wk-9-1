import type { Bookmark, Point } from '@/types'
import { generateId } from '@/utils'

export class BookmarkModel {
  private bookmarks: Map<string, Bookmark> = new Map()
  private listeners: Set<() => void> = new Set()

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener())
  }

  getAll(): Bookmark[] {
    return Array.from(this.bookmarks.values()).sort((a, b) => a.createdAt - b.createdAt)
  }

  getById(id: string): Bookmark | undefined {
    return this.bookmarks.get(id)
  }

  getByPage(pageIndex: number): Bookmark[] {
    return this.getAll().filter((b) => b.pageIndex === pageIndex)
  }

  add(pageIndex: number, label: string, position?: Point): Bookmark {
    const now = Date.now()
    const bookmark: Bookmark = {
      id: generateId(),
      pageIndex,
      position,
      label,
      createdAt: now,
    }
    this.bookmarks.set(bookmark.id, bookmark)
    this.notify()
    return bookmark
  }

  update(id: string, updates: Partial<Bookmark>): Bookmark | null {
    const bookmark = this.bookmarks.get(id)
    if (!bookmark) return null

    const updated = {
      ...bookmark,
      ...updates,
    }
    this.bookmarks.set(id, updated)
    this.notify()
    return updated
  }

  updateLabel(id: string, label: string): Bookmark | null {
    return this.update(id, { label })
  }

  delete(id: string): boolean {
    const result = this.bookmarks.delete(id)
    if (result) {
      this.notify()
    }
    return result
  }

  deleteByPage(pageIndex: number): number {
    const pageBookmarks = this.getByPage(pageIndex)
    pageBookmarks.forEach((b) => this.bookmarks.delete(b.id))
    if (pageBookmarks.length > 0) {
      this.notify()
    }
    return pageBookmarks.length
  }

  clear(): void {
    this.bookmarks.clear()
    this.notify()
  }

  load(bookmarks: Bookmark[]): void {
    this.bookmarks.clear()
    bookmarks.forEach((b) => this.bookmarks.set(b.id, b))
    this.notify()
  }

  hasPageBookmark(pageIndex: number): boolean {
    return this.getAll().some((b) => b.pageIndex === pageIndex)
  }

  togglePageBookmark(pageIndex: number, label: string): Bookmark | null {
    const existing = this.getByPage(pageIndex)
    if (existing.length > 0) {
      existing.forEach((b) => this.delete(b.id))
      return null
    }
    return this.add(pageIndex, label)
  }

  getCount(): number {
    return this.bookmarks.size
  }
}

export const bookmarkModel = new BookmarkModel()
