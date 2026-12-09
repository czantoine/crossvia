import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function waitForApp(page) {
  await page.goto('/')
  await expect(page.locator('.app-shell')).toBeVisible()
  const animatedPage = page.locator('.page-enter').first()
  if (await animatedPage.count()) {
    await expect(animatedPage).toHaveCSS('opacity', '1')
  }
}

async function openMobileNavigation(page) {
  const menu = page.locator('.mobile-menu')
  if (await menu.isVisible()) {
    await menu.click()
    await expect(page.locator('.sidebar')).toHaveClass(/sidebar-open/)
  }
}

test('has no serious automatic accessibility violations', async ({ page }) => {
  await waitForApp(page)
  const results = await new AxeBuilder({ page }).analyze()
  const serious = results.violations.filter((violation) =>
    violation.impact === 'serious' || violation.impact === 'critical',
  )
  expect(serious, serious.map((violation) => `${violation.id}: ${violation.help}`).join('\n')).toEqual([])
})

test('loads the notes workspace', async ({ page }) => {
  await waitForApp(page)
  await expect(page.getByRole('navigation', { name: 'Main navigation' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Notes', exact: true })).toBeVisible()
})

test('creates a Markdown note', async ({ page }) => {
  await waitForApp(page)
  await page.locator('.top-new-note').click()
  await expect(page.getByLabel('Give this page a title...')).toBeVisible()
  await page.getByLabel('Give this page a title...').fill('Playwright note')
  await page.getByLabel('Start writing in Markdown...').fill('# Hello\n\nCreated by Playwright')
  await expect(page.getByRole('heading', { name: 'Hello' })).toBeVisible()
})

test('queues a workspace edit while offline and resumes on reconnect', async ({ page, context }) => {
  await waitForApp(page)
  await page.locator('.top-new-note').click()
  await expect(page.getByLabel('Give this page a title...')).toBeVisible()
  await context.setOffline(true)
  await expect(page.locator('.offline-notice')).toBeVisible()
  await page.getByLabel('Give this page a title...').fill('Offline title')
  await expect(page.getByText(/Pending|En attente/)).toBeVisible({ timeout: 10_000 })
  await context.setOffline(false)
  await expect(page.getByText(/Saved|Saved to|Saved on|Sauvegardé|Enregistré/)).toBeVisible({ timeout: 15_000 })
})

test('opens the command palette and filters notes by content', async ({ page }) => {
  await waitForApp(page)
  await page.keyboard.press('Control+K')
  await expect(page.getByPlaceholder('Search actions and notes...')).toBeVisible()
  await page.keyboard.press('Escape')
  await openMobileNavigation(page)
  await page.getByRole('button', { name: 'Content', exact: true }).click()
  await page.getByPlaceholder('Search notes...').fill('__no_matching_note__')
  await expect(page.getByText('No notes found')).toBeVisible()
})

test('navigates core views', async ({ page }) => {
  await waitForApp(page)
  for (const name of ['Projects', 'Calendar', 'Graph', 'Statistics', 'Budget']) {
    await openMobileNavigation(page)
    await page.getByRole('button', { name, exact: true }).click()
    await expect(page.locator('.page-heading-row, .document-toolbar')).toBeVisible()
  }
})
