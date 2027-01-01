// SPDX-License-Identifier: Apache-2.0

/** What a computer says with a code, for a person: the sentence the language has for it, and the code for whoever is asked for help. */
export function whyOf(said: Record<string, string>, why: unknown): string {
  const text = String(why)
  const code = /^[A-Z][A-Z\d_]{3,}\b/.exec(text)?.[0]
  if (code) return said[code] ? `${said[code]} (${code})` : text
  return said[text] ?? text
}
