import type { Page } from '@playwright/test'
import { expect } from './fixtures.ts'

export async function expectTargetSizes(page: Page, minimum: number, what: string) {
  const small = await page.evaluate((min) => {
    const selector = [
      'button',
      'a[href]',
      'input:not([type="hidden"])',
      'select',
      'textarea',
      '[role="gridcell"][tabindex]',
      '[role="switch"]',
      '[role="tab"]',
      '[role="radio"]',
      '[role="checkbox"]',
    ].join(',')
    const found: string[] = []
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      if (element.closest('[aria-hidden="true"], .visually-hidden, [inert]')) continue
      if (element.getAttribute('role') === 'spinbutton') continue
      const style = getComputedStyle(element)
      if (style.visibility === 'hidden' || style.display === 'none') continue
      if (element.tagName === 'A' && style.display === 'inline') continue
      let box = element.getBoundingClientRect()
      if (box.width <= 2 || box.height <= 2) {
        const label = element.closest('label')
        if (!label) continue
        box = label.getBoundingClientRect()
      }
      if (box.width === 0 || box.height === 0) continue
      if (box.bottom < 0 || box.top > window.innerHeight || box.right < 0 || box.left > window.innerWidth) continue
      if (Math.round(box.width) < min || Math.round(box.height) < min) {
        const name = element.getAttribute('aria-label') ?? element.textContent?.trim().slice(0, 40) ?? ''
        found.push(`${element.tagName.toLowerCase()} "${name}" ${Math.round(box.width)}×${Math.round(box.height)}`)
      }
    }
    return found
  }, minimum)
  expect(small, `targets under ${minimum}px on ${what}`).toEqual([])
}

export async function expectOnePrimaryPerRegion(page: Page, what: string) {
  const crowded = await page.evaluate(() => {
    const regions = 'main, aside, header, nav, footer, [role="dialog"], [role="alertdialog"], section[aria-label], section[aria-labelledby], [role="region"]'
    const counts = new Map<Element, number>()
    for (const button of document.querySelectorAll<HTMLElement>('[data-variant="primary"]')) {
      const box = button.getBoundingClientRect()
      if (box.width === 0 || box.height === 0) continue
      const region = button.closest(regions) ?? document.body
      counts.set(region, (counts.get(region) ?? 0) + 1)
    }
    return [...counts].filter(([, count]) => count > 1).map(([region, count]) => `${region.tagName.toLowerCase()} "${region.getAttribute('aria-label') ?? ''}": ${count}`)
  })
  expect(crowded, `regions with more than one primary action on ${what}`).toEqual([])
}

export async function expectNavigationSize(page: Page, count: number) {
  const links = page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link')
  await expect(links).toHaveCount(count)
  expect(count).toBeLessThanOrEqual(5)
}

export async function fitsTheScreen(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow, 'sideways scrolling').toBeLessThanOrEqual(0)
}
