import { expect, test } from '@playwright/test';

test('Gamffun Proxy opens the restricted launcher from navigation and the old bookmark', async ({ page }) => {
  await page.route('https://**/*', route => route.abort());
  await page.goto('/#home');
  const nav = page.getByRole('navigation', { name: 'Arcade navigation' });
  const link = nav.getByRole('link', { name: 'Gamffun Proxy', exact: true });
  await link.click();
  await expect(page).toHaveURL(/#gamffun-proxy$/);

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Gamffun Proxy', exact: true })).toBeVisible();
  await expect(main.getByText('Restricted access', { exact: true })).toBeVisible();
  await expect(main.getByRole('link', { name: 'Get membership' }))
    .toHaveAttribute('href', /Gamffun%20Proxy%20membership$/);
  await expect(main.getByRole('link', { name: 'Open Gamffun Proxy' })).toHaveCount(0);

  await page.goto('/#plus');
  await expect(main.getByRole('heading', { name: 'Gamffun Proxy', exact: true })).toBeVisible();
  await expect(link).toHaveAttribute('aria-current', 'page');
  await main.getByRole('link', { name: 'Back to the arcade' }).click();
  await expect(page).toHaveURL(/#home$/);
});

test('Gamffun Proxy uses the configured HTTPS destination with legacy metadata support', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () => {
      for (const [name, content] of [
        ['gamffun-proxy-url', 'https://arcade.example.test/'],
        ['gamffun-plus-url', 'https://older.example.test/']
      ]) {
        const meta = document.createElement('meta');
        meta.name = name;
        meta.content = content;
        document.head.append(meta);
      }
    });
  });

  await page.goto('/#gamffun-proxy');
  const destination = page.getByRole('link', { name: 'Open Gamffun Proxy' });
  await expect(destination).toHaveAttribute('href', 'https://arcade.example.test/');

  await page.evaluate(() => { document.querySelector('meta[name="gamffun-proxy-url"]').content = 'http://example.test/'; });
  await page.goto('/#games');
  await page.goto('/#plus');
  await expect(destination).toHaveAttribute('href', 'https://older.example.test/');
});
