import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', '.verify')
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})

await page.goto('http://127.0.0.1:5174/', { waitUntil: 'domcontentloaded' })
await page.getByRole('heading', { name: 'Find campus parking' }).waitFor()
const themeToggle = page.getByRole('button', { name: 'Dark mode' })
if (await themeToggle.getAttribute('aria-pressed') !== 'false') throw new Error('expected light by default')
await themeToggle.click()
await page.locator('html.dark').waitFor({ state: 'attached' })
await page.screenshot({ path: join(outDir, '00-dark-home.png') })
await page.reload({ waitUntil: 'domcontentloaded' })
await page.locator('html.dark').waitFor({ state: 'attached' })
if (process.env.VERIFY_THEME !== 'dark') {
  await themeToggle.click()
  await page.locator('html.dark').waitFor({ state: 'detached' })
}
await page.screenshot({ path: join(outDir, '01-home.png') })

await page.getByRole('button', { name: /Morrill Hall/ }).click()
await page.getByRole('button', { name: /Gates Hall/ }).click()
await page.getByRole('button', { name: /Gates Hall/ }).click()
await page.getByRole('button', { name: /Morrill Hall/ }).click()
await page.getByRole('button', { name: 'Find parking' }).click()
await page.getByRole('heading', { level: 2 }).waitFor()
const foundName = await page.getByRole('heading', { level: 2 }).innerText()
console.log('find parking opened', foundName)

await page.waitForTimeout(400)
await page.locator('.lot-a-lot').click({ force: true })
await page.getByRole('heading', { name: 'A Lot' }).waitFor()
await page.getByText('No spaces are currently estimated.').waitFor()
await page.getByText('A Permit eligible').waitFor()
await page.screenshot({ path: join(outDir, '02-a-lot-full.png') })

await page.getByRole('button', { name: 'See nearby alternatives' }).click()
await page.getByRole('heading', { name: 'Nearby alternatives' }).waitFor()
await page.getByText('Recommended').waitFor()
await page.screenshot({ path: join(outDir, '03-alternatives.png') })

await page.getByRole('button', { name: /^Hoy Road Garage/ }).click()
await page.getByRole('heading', { name: 'Confirm parking' }).waitFor()
await page.getByRole('button', { name: 'Pay $4.00' }).waitFor()
await page.screenshot({ path: join(outDir, '04-confirm.png') })
await page.getByRole('button', { name: 'Pay $4.00' }).click()

await page.getByRole('heading', { name: 'Parking started' }).waitFor()
await page.getByRole('button', { name: 'View active parking' }).click()
await page.getByText(/Ends /).waitFor()
const before = await page.locator('span.tabular-nums').innerText()
await page.waitForTimeout(1100)
const after = await page.locator('span.tabular-nums').innerText()
console.log('timer', before, '->', after)
if (before === after) throw new Error('timer did not count down')

await page.getByRole('button', { name: 'Extend parking (+30 min)' }).click()
await page.getByText('Extended session by 30 minutes').waitFor()
const extended = await page.locator('span.tabular-nums').innerText()
console.log('extended', extended)
await page.screenshot({ path: join(outDir, '05-timer.png') })

await page.getByRole('button', { name: /Leaving early/ }).click()
await page.getByRole('heading', { name: 'Get time back.' }).waitFor()
await page.screenshot({ path: join(outDir, '06-early-exit.png') })
await page.getByRole('button', { name: /Accept \$/ }).click()
await page.getByRole('heading', { name: 'Find campus parking' }).waitFor()
await page.locator('header').getByText(/\$[\d.]+ credit/).waitFor()
await page.screenshot({ path: join(outDir, '07-credit.png') })

const conditions = page.getByRole('button', { name: 'Campus conditions' })
await conditions.click()
await page.getByRole('button', { name: 'Stale data' }).click()
await page.keyboard.press('Escape')
await page.locator('.lot-a-lot').click({ force: true })
await page.getByText('Availability unknown').waitFor()
await page.screenshot({ path: join(outDir, '08-stale.png') })
await page.getByRole('button', { name: 'Close' }).click()

await conditions.click()
await page.getByRole('button', { name: 'Live counts' }).click()
await page.getByRole('button', { name: 'Off-peak' }).click()
await conditions.click()
await page.locator('.lot-a-lot').click({ force: true })
await page.getByText(/Est\. 26 spaces open/).waitFor()
await page.screenshot({ path: join(outDir, '09-offpeak.png') })

await page.getByRole('button', { name: 'Close' }).click()
await page.locator('.lot-hoy-road').click({ force: true })
await page.getByRole('heading', { name: 'Hoy Road Garage' }).waitFor()
await page.waitForTimeout(400)
await page.locator('.lot-peterson-lot').click({ force: true })
await page.getByRole('heading', { name: 'Peterson Lot' }).waitFor()
await page.waitForTimeout(400)
await page.locator('.lot-forest-home').click({ force: true })
await page.getByRole('heading', { name: 'Forest Home Garage' }).waitFor()
console.log('featured lots are tappable')

const serious = errors.filter((message) => !/tile|openstreetmap|Failed to load resource/i.test(message))
if (serious.length) {
  console.log('PAGE ERRORS')
  serious.forEach((message) => console.log(message))
  throw new Error('page errors')
}

await browser.close()
console.log('mobile flow ok')
