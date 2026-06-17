import type { FormField, Rect } from '@/types'
import { generateId } from '@/utils'

export class FormModel {
  private fields: Map<string, FormField> = new Map()
  private listeners: Set<() => void> = new Set()

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify(): void {
    this.listeners.forEach((listener) => listener())
  }

  getAll(): FormField[] {
    return Array.from(this.fields.values()).sort((a, b) => {
      if (a.pageIndex !== b.pageIndex) return a.pageIndex - b.pageIndex
      return a.name.localeCompare(b.name)
    })
  }

  getById(id: string): FormField | undefined {
    return this.fields.get(id)
  }

  getByPage(pageIndex: number): FormField[] {
    return this.getAll().filter((f) => f.pageIndex === pageIndex)
  }

  getByName(name: string): FormField | undefined {
    return this.getAll().find((f) => f.name === name)
  }

  add(
    pageIndex: number,
    type: FormField['type'],
    name: string,
    value: string | boolean,
    rect: Rect
  ): FormField {
    const field: FormField = {
      id: generateId(),
      pageIndex,
      type,
      name,
      value,
      rect,
    }
    this.fields.set(field.id, field)
    this.notify()
    return field
  }

  update(id: string, updates: Partial<FormField>): FormField | null {
    const field = this.fields.get(id)
    if (!field) return null

    const updated = { ...field, ...updates }
    this.fields.set(id, updated)
    this.notify()
    return updated
  }

  updateValue(id: string, value: string | boolean): FormField | null {
    return this.update(id, { value })
  }

  delete(id: string): boolean {
    const result = this.fields.delete(id)
    if (result) {
      this.notify()
    }
    return result
  }

  clear(): void {
    this.fields.clear()
    this.notify()
  }

  load(fields: FormField[]): void {
    this.fields.clear()
    fields.forEach((f) => this.fields.set(f.id, f))
    this.notify()
  }

  getValues(): Record<string, string | boolean> {
    const values: Record<string, string | boolean> = {}
    this.fields.forEach((field) => {
      values[field.name] = field.value
    })
    return values
  }

  exportFDF(): string {
    const values = this.getValues()
    let fdf = '%FDF-1.2\n1 0 obj\n<< /FDF << /Fields [\n'
    
    Object.entries(values).forEach(([name, value]) => {
      const valueStr = typeof value === 'boolean' 
        ? value ? '/Yes' : '/Off'
        : `(${this.escapeString(String(value))})`
      fdf += `<< /T (${this.escapeString(name)}) /V ${valueStr} >>\n`
    })
    
    fdf += '] >> >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF'
    return fdf
  }

  private escapeString(str: string): string {
    return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  }

  validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = []
    const seenNames = new Set<string>()

    this.fields.forEach((field) => {
      if (!field.name.trim()) {
        errors.push(`字段 ${field.id} 名称不能为空`)
      }
      if (seenNames.has(field.name)) {
        errors.push(`字段名称 "${field.name}" 重复`)
      }
      seenNames.add(field.name)
    })

    return {
      valid: errors.length === 0,
      errors,
    }
  }

  getStats(): {
    total: number
    byType: Record<FormField['type'], number>
    filled: number
  } {
    const all = this.getAll()
    const byType: Record<string, number> = {}
    let filled = 0

    all.forEach((f) => {
      byType[f.type] = (byType[f.type] || 0) + 1
      if (f.value !== '' && f.value !== false) {
        filled++
      }
    })

    return {
      total: all.length,
      byType: byType as Record<FormField['type'], number>,
      filled,
    }
  }
}

export const formModel = new FormModel()
