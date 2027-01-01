// SPDX-License-Identifier: Apache-2.0
import type { Language } from '../words/index.ts'
import { held } from './text.ts'

/** The day of a moment on the calendar of this computer: 2027-01-31. */
export function dayOf(iso: string): string {
  const at = new Date(iso)
  return [at.getFullYear(), at.getMonth() + 1, at.getDate()].map((part) => String(part).padStart(2, '0')).join('-')
}

/** A moment on the clock of this computer, as its reader writes one. */
export const when = (iso: string, language: Language): string => held(new Intl.DateTimeFormat(language === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)))
