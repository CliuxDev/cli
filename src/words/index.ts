// SPDX-License-Identifier: Apache-2.0
import { en } from './en.ts'
import { tr } from './tr.ts'

export type Words = typeof en
export const LANGUAGES = ['en', 'tr'] as const
export type Language = (typeof LANGUAGES)[number]

const WORDS: Record<Language, Words> = { en, tr }
export const wordsOf = (language: Language): Words => WORDS[language]
export const isLanguage = (said: string): said is Language => (LANGUAGES as readonly string[]).includes(said)

/** What was asked for on the line, then in the environment, then what the system speaks. English when none is ours. */
export function languageOf(flag: string | null, env: Readonly<Record<string, string | undefined>>): Language {
  const system = env.LC_ALL || env.LC_MESSAGES || env.LANG || Intl.DateTimeFormat().resolvedOptions().locale
  const known = [flag, env.CLIUX_LANG, system].map((said) => said?.slice(0, 2).toLowerCase() ?? '').find(isLanguage)
  return known ?? 'en'
}
