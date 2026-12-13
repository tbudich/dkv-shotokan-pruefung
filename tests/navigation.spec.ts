import { test, expect } from '@playwright/test'

test.describe('tab bar + back button', () => {
  test('tabs route to overview, Hinweise, glossary, and settings', async ({ page }) => {
    await page.goto('#/')
    await page.getByRole('link', { name: /Glossar/ }).click()
    await expect(page).toHaveURL(/#\/glossar/)
    await expect(page.getByRole('heading', { name: /Glossar/ })).toBeVisible()

    await page.getByRole('link', { name: /Hinweise/ }).click()
    await expect(page).toHaveURL(/#\/hinweise/)
    await expect(page.getByRole('heading', { name: /Hinweise/ })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Legende zu Grundschule/ })).toBeVisible()

    await page.getByRole('link', { name: /Einstellung/ }).click()
    await expect(page).toHaveURL(/#\/einstellung/)
    await expect(page.getByRole('heading', { name: /Einstellung/ })).toBeVisible()

    await page.getByRole('link', { name: /Gürtel/ }).click()
    await expect(page.locator('.grade-card').first()).toBeVisible()
  })

  test('back button on a grade returns to the overview', async ({ page }) => {
    await page.goto('#/grade/5-kyu')
    await expect(page.locator('.belt-head .head-title')).toHaveText('5. Kyu')
    await page.getByRole('button', { name: /Zur Gürtel-Übersicht/ }).click()
    await expect(page.locator('.grade-card').first()).toBeVisible()
  })

  test('back button pops to the overview instead of growing the history', async ({ page }) => {
    await page.goto('#/')
    const entries = await page.evaluate(() => history.length)
    await page.locator('a[href="#/grade/5-kyu"]').click()
    // Prev/next is a lateral move and must not add history entries either.
    await page.locator('.gradenav-btn.next').click()
    await expect(page.locator('.belt-head .head-title')).toHaveText('4. Kyu')
    await page.getByRole('button', { name: /Zur Gürtel-Übersicht/ }).click()
    await expect(page.locator('.grade-card').first()).toBeVisible()
    await expect(page).toHaveURL(/#\/$/)

    // Only one entry was ever added (the grade, now "forward" of the overview):
    // neither prev/next nor the back button pushed another one.
    expect(await page.evaluate(() => history.length)).toBe(entries + 1)
    await page.goForward()
    await expect(page.locator('.belt-head .head-title')).toHaveText('4. Kyu')
  })

  test('system back from a grade returns to the overview', async ({ page }) => {
    await page.goto('#/')
    await page.locator('a[href="#/grade/5-kyu"]').click()
    await page.locator('.gradenav-btn.next').click()
    await page.goBack()
    await expect(page.locator('.grade-card').first()).toBeVisible()
  })

  test('the search is still there after opening a grade and going back', async ({ page }) => {
    await page.goto('#/')
    const search = page.getByPlaceholder(/Suche/)
    await search.fill('mae geri')
    const hits = await page.locator('.grade-card').count()
    expect(hits).toBeGreaterThan(0)
    expect(hits).toBeLessThan(17)

    await page.locator('.grade-card').first().click()
    await expect(page.locator('.belt-head')).toBeVisible()
    await page.getByRole('button', { name: /Zur Gürtel-Übersicht/ }).click()
    await expect(search).toHaveValue('mae geri')
    await expect(page.locator('.grade-card')).toHaveCount(hits)

    // A fresh visit via the tab bar starts with an empty search.
    await page.locator('.tabbar').getByRole('link', { name: /Glossar/ }).click()
    await expect(page.getByRole('heading', { name: /Glossar/ })).toBeVisible()
    await page.locator('.tabbar').getByRole('link', { name: /Gürtel/ }).click()
    await expect(page.locator('.grade-card')).toHaveCount(17)
    await expect(page.getByPlaceholder(/Suche/)).toHaveValue('')
  })
})
