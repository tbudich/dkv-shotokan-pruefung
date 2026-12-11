import { test, expect, type Page } from '@playwright/test'

// Regression: after opening a belt and scrolling, the bottom tab bar used to
// scroll along with the page on mobile. The shell now scrolls only <main
// class="scroller">; both bars must stay pinned to the viewport edges.

test.use({ viewport: { width: 390, height: 664 }, hasTouch: true })

async function assertBarsPinned(page: Page) {
  const vh = page.viewportSize()!.height
  const bars = await page.evaluate(() => {
    const top = document.querySelector('.appbar')!.getBoundingClientRect()
    const bottom = document.querySelector('.tabbar')!.getBoundingClientRect()
    return {
      appTop: top.top,
      tabBottom: bottom.bottom,
      docScroll: document.scrollingElement!.scrollTop,
    }
  })
  expect(bars.docScroll).toBe(0)
  expect(bars.appTop).toBe(0)
  expect(Math.round(bars.tabBottom)).toBe(vh)
}

async function scrollerTop(page: Page) {
  return page.locator('.scroller').evaluate((el) => el.scrollTop)
}

test('app bar and tab bar stay pinned while scrolling a grade', async ({ page }) => {
  await page.goto('./')
  await page.locator('a[href="#/grade/1-dan"]').first().click()
  await expect(page.locator('.appbar .head-title')).toHaveText('1. Dan')
  await assertBarsPinned(page)

  // Scroll down in steps, then far past the end (overscroll).
  await page.mouse.move(195, 330)
  for (let i = 0; i < 6; i++) {
    await page.mouse.wheel(0, 400)
    await assertBarsPinned(page)
  }
  await page.mouse.wheel(0, 20000)
  await expect.poll(() => scrollerTop(page)).toBeGreaterThan(0)
  await assertBarsPinned(page)

  // The prev/next footer sits directly above the tab bar at the end.
  const nav = await page.locator('.gradenav').boundingBox()
  const tab = await page.locator('.tabbar').boundingBox()
  expect(Math.round(nav!.y + nav!.height)).toBeLessThanOrEqual(Math.round(tab!.y))

  // Overscroll back past the top.
  for (let i = 0; i < 15; i++) await page.mouse.wheel(0, -1500)
  await expect.poll(() => scrollerTop(page)).toBe(0)
  await assertBarsPinned(page)
})

test('navigating to another grade starts at the top', async ({ page }) => {
  await page.goto('./#/grade/4-kyu')
  await page.mouse.move(195, 330)
  await page.mouse.wheel(0, 20000)
  await expect.poll(() => scrollerTop(page)).toBeGreaterThan(0)

  await page.locator('.gradenav-btn.next').click()
  await expect(page.locator('.appbar .head-title')).toHaveText('3. Kyu')
  expect(await scrollerTop(page)).toBe(0)
  await assertBarsPinned(page)
})

test('keyboard scrolling works without clicking into the page first', async ({ page }) => {
  await page.goto('./#/grade/1-dan')
  await expect(page.locator('.gradenav')).toBeVisible()
  await page.keyboard.press('PageDown')
  await expect.poll(() => scrollerTop(page)).toBeGreaterThan(0)
  await assertBarsPinned(page)
})

test.describe('narrow phone (320px)', () => {
  test.use({ viewport: { width: 320, height: 568 } })

  test('no card content is cut off on any grade', async ({ page }) => {
    const ids = await page.goto('./').then(() =>
      page.locator('.grade-card').evaluateAll((els) =>
        els.map((el) => el.getAttribute('href')!.replace('#/grade/', '')),
      ),
    )
    expect(ids).toHaveLength(17)
    for (const id of ids) {
      await page.goto(`./#/grade/${id}`)
      await expect(page.locator('.gradenav')).toBeVisible()
      // Cards clip their overflow, so anything past the right edge is lost text.
      const cut = await page.evaluate(() => {
        const out: string[] = []
        document.querySelectorAll('.card').forEach((card) => {
          const edge = card.getBoundingClientRect().right
          card.querySelectorAll('*').forEach((el) => {
            for (const r of el.getClientRects()) {
              if (r.width > 0 && r.right > edge - 1) {
                out.push(`${el.className}: ${el.textContent?.slice(0, 30)}`)
                break
              }
            }
          })
        })
        return out
      })
      expect(cut, id).toEqual([])
    }
  })

  test('the Kihon table fits the card on every grade', async ({ page }) => {
    for (const id of ['9-kyu', '6-kyu', '1-kyu', '2-dan']) {
      await page.goto(`./#/grade/${id}`)
      const table = page.locator('.kihon-table')
      await expect(table).toBeVisible()
      const fits = await table.evaluate((el) => {
        const card = el.closest('.card-body')!.getBoundingClientRect()
        const rep = el.querySelector('td.c-rep')!.getBoundingClientRect()
        return el.getBoundingClientRect().right <= card.right + 0.5 && rep.right <= card.right + 0.5
      })
      expect(fits, id).toBe(true)
    }
  })
})

test('printing flows the whole grade instead of one clipped screen', async ({ page }) => {
  await page.goto('./#/grade/1-dan')
  await expect(page.locator('.gradenav')).toBeVisible()
  await page.emulateMedia({ media: 'print' })
  const layout = await page.evaluate(() => ({
    barPosition: getComputedStyle(document.querySelector('.appbar')!).position,
    docHeight: document.documentElement.scrollHeight,
    viewport: innerHeight,
    tabbar: getComputedStyle(document.querySelector('.tabbar')!).display,
  }))
  expect(layout.barPosition).toBe('static')
  expect(layout.tabbar).toBe('none')
  expect(layout.docHeight).toBeGreaterThan(layout.viewport * 2)
})
