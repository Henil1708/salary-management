import { expect, test } from '@playwright/test'
import { PASSWORD } from './settings.ts'

test('HR finds someone who is paid too little and gives them a raise', async ({ page }) => {
  // Asking for a page without login leads to login, and then back to that page.
  await page.goto('/fair-pay')
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Log in' }).click()

  const meera = page.getByRole('row', { name: /Meera Kulkarni/ })
  await expect(meera).toContainText('39.9% below')

  await page.getByRole('link', { name: 'Employees' }).click()
  await page.getByLabel('Search by name').fill('meera kulk')
  await page.getByRole('link', { name: 'Meera Kulkarni' }).click()
  await expect(page.getByTestId('current-salary')).toContainText('INR 19,32,000')

  await page.getByRole('button', { name: 'Record a raise' }).click()
  await page.getByLabel('New salary per year').fill('3200000')
  await page.getByRole('dialog').getByLabel('From').fill(new Date().toISOString().slice(0, 10))
  await page.getByLabel('Reason').fill('Paid less than others in the same job')
  await page.getByRole('button', { name: 'Save raise' }).click()

  await expect(page.getByTestId('current-salary')).toContainText('INR 32,00,000')
  const newest = page.getByRole('table').getByRole('row').nth(1)
  await expect(newest).toContainText('INR 32,00,000')
  await expect(newest).toContainText('Paid less than others in the same job')

  await page.getByRole('link', { name: 'Fair pay' }).click()
  await expect(page.getByText('outside the limit')).toBeVisible()
  await expect(meera).toHaveCount(0)

  await page.getByRole('button', { name: 'Log out' }).click()
  // Wait for the logout itself, before asking for a page again.
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible()
  await page.goto('/employees')
  await expect(page.getByRole('button', { name: 'Log in' })).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
})
