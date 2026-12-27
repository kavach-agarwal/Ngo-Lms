import { test, expect } from '@playwright/test';

test('homepage loads', async ({ page }) => {
  await page.goto('http://localhost:5174/');
  await expect(page).toHaveURL(/localhost/);
});