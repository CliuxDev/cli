// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { REASONS } from '../src/cli/refusal.ts'
import { en } from '../src/words/en.ts'
import { languageOf } from '../src/words/index.ts'
import { findingInTurkish } from '../src/words/tr-findings.ts'
import { tr } from '../src/words/tr.ts'

const paths = (value: unknown, at = ''): string[] => (value && typeof value === 'object' ? Object.entries(value).flatMap(([key, one]) => paths(one, `${at}.${key}`)) : [at])

test('both languages say the same things', () => {
  assert.deepEqual(paths(tr).sort(), paths(en).sort())
  assert.deepEqual(Object.keys(en.refusals).sort(), Object.keys(REASONS).sort())
})

test('the language is the one asked for, then the one of the system', () => {
  assert.equal(languageOf('tr', { LANG: 'en_US' }), 'tr')
  assert.equal(languageOf(null, { CLIUX_LANG: 'tr', LANG: 'en_US' }), 'tr')
  assert.equal(languageOf(null, { LANG: 'tr_TR.UTF-8' }), 'tr')
  assert.equal(languageOf(null, { LANG: 'de_DE.UTF-8' }), 'en')
  assert.equal(languageOf(null, { LC_ALL: 'C' }), 'en')
})

/*
  Every sentence of the checker is read off its source: a text in quotes that
  is handed to error, warn, advise or say. What stands in `${}` is filled in
  with a word. A sentence nobody put into Turkish fails here by name.
*/
/** Pieces of its source that look like a sentence and are never said alone. */
const NO_SENTENCE = new Set(['plugin-rules.json is not beside this program. Install the skill again, with its whole folder.', 'say(where, what)', 'the path word', 'the Meta Pixel', 'a known tracker', 'any time', 'at the end'])

test('everything the checker can say has a Turkish sentence', () => {
  const source = readFileSync(new URL('../assets/check-plugin/check-plugin.mjs', import.meta.url), 'utf8')
  const texts = new Set<string>()
  for (const line of source.split('\n')) {
    if (!/\b(?:error|warn|advise|say|return|push)\(?|^\s+\['/.test(line)) continue
    for (const [, , text] of line.matchAll(/(['`])((?:(?!\1)[^\\]|\\.)*)\1/g)) if (/^(?!--)(?:"?\$\{|"?[a-z<\d])[^=]* /.test(text!) && !/^(?:https?|sha|utf)/.test(text!)) texts.add(text!)
  }
  const said = [...texts].map((text) => text.replaceAll('${where} ${what}', 'slug is missing').replace(/\$\{(?:[^{}]|\{[^}]*\})*(?:length|limits|MIB|minLength|maxLength|minimum|maximum|minItems|maxItems|Minimum)[^}]*\}/g, '7').replace(/\$\{(?:[^{}]|\{[^}]*\})*\}/g, 'word').replace(/\\'/g, "'"))
  assert.ok(said.length > 60, String(said.length))
  const english = said.filter((text) => !NO_SENTENCE.has(text) && findingInTurkish(text) === text && findingInTurkish(`slug ${text}`) === `slug ${text}` && findingInTurkish(`the path ${text}`) === `the path ${text}`)
  assert.deepEqual(english, [])
})

test('a longer sentence keeps the name of its field', () => {
  assert.equal(findingInTurkish('surfaces.widget.entry the path has a backslash'), 'surfaces.widget.entry: yol ters eğik çizgi içeriyor')
  assert.equal(findingInTurkish('slug is shorter than 3'), 'slug: 3 karakterden kısa')
  assert.equal(findingInTurkish('something nobody has seen'), 'something nobody has seen')
})
