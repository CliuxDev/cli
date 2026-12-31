// SPDX-License-Identifier: Apache-2.0
import type { Language } from '../words/index.ts'

/** A moment on the clock of this computer, as its reader writes one. */
export const when = (iso: string, language: Language): string => new Intl.DateTimeFormat(language === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
