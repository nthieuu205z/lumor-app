const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

async function chup() {
  const outDir = path.resolve(process.argv[2] || 'docs/plans/demo-dieu-khien-anh')
  const url = process.env.DIEU_KHIEN_URL || 'http://host.docker.internal:18081/dieu-khien'
  fs.mkdirSync(outDir, { recursive: true })

  const launchOpts = { headless: true }
  if (process.env.PW_EXECUTABLE) {
    launchOpts.executablePath = process.env.PW_EXECUTABLE
  } else if (process.env.PW_CHANNEL) {
    launchOpts.channel = process.env.PW_CHANNEL
  }

  const browser = await chromium.launch(launchOpts)
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text())
    })

    await page.goto(url, { waitUntil: 'networkidle' })
    await page.waitForSelector('[data-hop-cat="hop-cat-1"]')

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.screenshot({ path: path.join(outDir, '1440-danh-sach.png'), fullPage: true })
    const overflow1440 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: path.join(outDir, '390-danh-sach.png'), fullPage: true })
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.click('[data-hop-cat="hop-cat-1"] button[data-action="tua"]')
    await page.waitForSelector('[data-hop-cat="hop-cat-1"] .phan-hoi.ok')

    await page.screenshot({ path: path.join(outDir, '1440-sau-tua.png'), fullPage: true })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({ path: path.join(outDir, '390-sau-tua.png'), fullPage: true })
    const overflow390Sau = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)

    if (overflow1440 || overflow390 || overflow390Sau) {
      throw new Error(`Tràn ngang màn hình: 1440=${overflow1440}, 390=${overflow390}, 390-sau=${overflow390Sau}`)
    }
    if (errors.length > 0) {
      throw new Error('Console/page errors: ' + errors.join('; '))
    }
    console.log('Captured 4 screenshots to ' + outDir)
  } finally {
    await browser.close()
  }
}

chup().catch((err) => {
  console.error(err)
  process.exit(1)
})
