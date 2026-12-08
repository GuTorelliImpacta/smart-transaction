import { expect, test } from '@playwright/test';

test.describe('sem backend (smoke)', () => {
  test('landing mostra proposta, CTA e não rola na horizontal', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Seu estoque no controle');
    await expect(page.getByRole('link', { name: 'Testar 14 dias grátis' }).first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('área logada exige login e preserva o destino', async ({ page }) => {
    await page.goto('/app/produtos');
    await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fprodutos/);
    await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible();
  });

  test('cadastro valida campos em português', async ({ page }) => {
    await page.goto('/cadastro');
    await page.getByRole('button', { name: 'Criar conta' }).click();
    await expect(page.getByText('Como podemos te chamar?')).toBeVisible();
    await expect(page.getByText('Aceite os termos para continuar.')).toBeVisible();
  });

  test('cabeçalhos de segurança e manifest PWA', async ({ page, request }) => {
    const res = await page.goto('/');
    const h = res!.headers();
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['strict-transport-security']).toContain('max-age');
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    const m = await (await request.get('/manifest.webmanifest')).json();
    expect(m.display).toBe('standalone');
    expect(m.icons.length).toBeGreaterThanOrEqual(3);
  });

  test('/app tem noindex e webhook rejeita sem assinatura', async ({ request }) => {
    expect((await request.post('/api/webhooks/stripe', { data: '{}' })).status()).toBe(400);
    expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /app');
  });
});
