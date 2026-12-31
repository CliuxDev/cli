// SPDX-License-Identifier: Apache-2.0
/** One setting of a manifest, with whatever its type brings along. */
export interface Field {
  key: string
  label: string
  type: 'text' | 'textarea' | 'number' | 'boolean' | 'select' | 'color' | 'url' | 'image'
  help?: string
  default?: string | number | boolean
  maxLength?: number
  placeholder?: string
  min?: number
  max?: number
  step?: number
  options?: Array<{ value: string; label: string }>
}
export type Values = Record<string, string | number | boolean>

const LONGEST = { text: 2000, textarea: 10_000 } as const

/** An address a plugin may be handed: https, and nobody's name or password in it. */
export function isHttps(text: string): boolean {
  try {
    const url = new URL(text.trim())
    return url.protocol === 'https:' && !url.username && !url.password && !/[\s\\]/.test(text.trim())
  } catch {
    return false
  }
}

/**
 * The settings a plugin reads: every key of the manifest is there, and each
 * holds what its type allows. What was saved under an older manifest and no
 * longer fits falls back to the default.
 */
export const valuesOf = (fields: readonly Field[], saved: Readonly<Record<string, unknown>>): Values =>
  Object.fromEntries(fields.map((field) => [field.key, valueOf(field, saved[field.key])]))

function valueOf(field: Field, saved: unknown): Values[string] {
  switch (field.type) {
    case 'number': {
      const number = typeof saved === 'number' && Number.isFinite(saved) ? saved : Number(field.default ?? field.min ?? 0)
      return Math.min(field.max ?? Infinity, Math.max(field.min ?? -Infinity, number))
    }
    case 'boolean':
      return typeof saved === 'boolean' ? saved : field.default === true
    case 'select':
      return field.options?.find((one) => one.value === saved)?.value ?? (field.default as string | undefined) ?? field.options?.[0]?.value ?? ''
    case 'color':
      return typeof saved === 'string' && /^#[0-9a-f]{6}$/i.test(saved) ? saved : ((field.default as string | undefined) ?? '#000000')
    case 'url':
    case 'image':
      return typeof saved === 'string' && (saved === '' || isHttps(saved)) ? saved.trim() : ((field.default as string | undefined) ?? '')
    default:
      return (typeof saved === 'string' ? saved : ((field.default as string | undefined) ?? '')).slice(0, field.maxLength ?? LONGEST[field.type])
  }
}
