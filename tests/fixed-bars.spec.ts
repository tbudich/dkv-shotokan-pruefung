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
