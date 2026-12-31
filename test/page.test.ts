// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { after, test } from 'node:test'
import { chromium, type FrameLocator, type Page } from 'playwright'
import { serve } from '../src/dev/server.ts'
import { wordsOf } from '../src/words/index.ts'
import { starter } from './helper.ts'

/*
  The page of `plugins dev` in a real browser, with the starters in it: the one
  place where the frame, its rules, the SDK and the page meet.
*/
const browser = await chromium.launch()
const closing: Array<() => Promise<void>> = [() => browser.close()]
after(async () => {
  for (const close of closing.toReversed()) await close()
})

async function opened(kind: 'both' | 'widget' | 'console', change: Parameters<typeof starter>[1] = {}, language: 'en' | 'tr' = 'en') {
  const folder = starter(kind, change)
  const server = await serve({ folder, port: 0, words: wordsOf(language), language, changed: () => {} })
  closing.push(() => server.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(8000)
  const faults: string[] = []
  page.on('pageerror', (error) => faults.push(error.message))
  await page.goto(server.url)
  return { page, folder, faults, frame: page.frameLocator('iframe') as FrameLocator }
}
const pick = (page: Page, label: string, option: string) => page.getByLabel(label, { exact: true }).selectOption({ label: option })

test('what is saved in the console stands on the page', async () => {
  const { page, frame, faults } = await opened('both')
  await frame.getByText('The opening hours are not here yet.').waitFor()
  await page.getByRole('button', { name: 'In the console' }).click()
  await frame.getByRole('checkbox').first().check()
  await frame.getByRole('button', { name: 'Save hours' }).click()
  await page.getByRole('cell', { name: 'public' }).waitFor()
  await page.getByRole('button', { name: 'On the page' }).click()
  await frame.getByText('Monday').waitFor()
  await page.getByRole('button', { name: 'Delete all' }).click()
  await frame.getByText('The opening hours are not here yet.').waitFor()
  assert.deepEqual(faults, [])
})

test('a setting that is changed is shown at once, and a link is offered and not opened', async () => {
  const { page, frame } = await opened('widget')
  await page.getByLabel('Text', { exact: true }).fill('Open again on Tuesday')
  await frame.getByText('Open again on Tuesday').waitFor()
  await page.getByLabel('Words on the button', { exact: true }).fill('More')
  await page.getByLabel('Where the button goes', { exact: true }).fill('https://example.com/news')
  await frame.getByRole('button', { name: 'More' }).click()
  assert.equal(await page.getByRole('link', { name: 'https://example.com/news' }).getAttribute('rel'), 'noopener noreferrer')
  assert.equal(page.context().pages().filter((one) => one.url().includes('example.com')).length, 0)
})

test('the ways Cliux can say no reach the plugin', async () => {
  const { page, frame } = await opened('console')
  const save = async (mood: string, says: RegExp) => {
    await pick(page, 'How Cliux answers', mood)
    await frame.getByRole('button', { name: 'Save' }).click()
    await frame.getByText(says).waitFor()
  }
  await save('As usual', /^Saved\.$/)
  await save('The person may only look', /not change it/)
  await save('The storage is full', /no room left/)
  await pick(page, 'How Cliux answers', 'With an error')
  await frame.getByText('The note could not be loaded').waitFor()
  await page.getByText('read-only').first().waitFor()
})

test('a saved file is shown without a click, and a broken manifest says what is wrong', async () => {
  const { page, frame, folder } = await opened('widget')
  await frame.getByText('We are closed on Monday.').waitFor()
  const file = join(folder, 'manifest.json')
  const manifest = readFileSync(file, 'utf8')
  writeFileSync(file, manifest.replace('We are closed on Monday.', 'We are back.'))
  await frame.getByText('We are back.').waitFor()
  writeFileSync(file, manifest.replace('"1.0.0"', '"one"'))
  await page.getByText('version must be three plain numbers, like 1.0.0').waitFor()
  writeFileSync(file, manifest)
  await frame.getByText('We are closed on Monday.').waitFor()
})

test('the plugin reaches neither the page around it nor the internet', async () => {
  const { page, frame } = await opened('widget', {
    'widget.js': () => `
      const tried = {}
      const attempt = async (name, work) => { try { await work(); tried[name] = 'done' } catch (error) { tried[name] = 'refused' } }
      await attempt('page', () => parent.document.title)
      await attempt('state', () => fetch(location.ancestorOrigins[0] + '/state'))
      await attempt('internet', () => fetch('https://example.com'))
      await attempt('storage', () => localStorage.getItem('a'))
      await attempt('cookie', () => document.cookie)
      document.body.textContent = JSON.stringify(tried)`,
  })
  await frame.getByText('refused').waitFor()
  assert.deepEqual(JSON.parse(await frame.locator('body').innerText()), { page: 'refused', state: 'refused', internet: 'refused', storage: 'refused', cookie: 'refused' })
  await page.close()
})

test('the page speaks the language that was asked for, and is as wide as a phone when told to', async () => {
  const { page, frame } = await opened('console', {}, 'tr')
  await page.getByRole('button', { name: 'Telefon' }).click()
  await frame.getByRole('button', { name: 'Save' }).waitFor()
  assert.equal(await page.locator('.box').evaluate((box) => (box as unknown as { offsetWidth: number }).offsetWidth), 375)
  await page.getByText('Yükleme bunu kabul eder.').waitFor()
})
