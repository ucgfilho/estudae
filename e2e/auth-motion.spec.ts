import { expect, test, type Page } from '@playwright/test';

async function fillRegistration(page: Page) {
  await page.getByRole('tab', { name: 'Cadastrar conta' }).click();
  await page.getByLabel('Seu nome completo').fill('Maria Oliveira');
  await page.getByLabel('E-mail').fill('maria@example.test');
  await page.getByLabel(/^Senha/).fill('senha-teste-123');
  await page.getByLabel('Confirmar senha').fill('senha-teste-123');
  await page.getByRole('button', { name: 'Próximo' }).click();
  await expect(page.getByRole('heading', { name: 'Escolha seu concurso' })).toBeFocused();
}

test('anima a abertura, o redimensionamento e a navegação entre etapas do cadastro', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Acesse sua conta' })).toBeVisible();
  const card = page.locator('.auth-access-inner');
  const stage = page.locator('.auth-stage');
  const viewport = page.locator('.auth-content-viewport');
  const contentFits = () => viewport.evaluate(element =>
    Math.abs(element.clientHeight - (element.firstElementChild as HTMLElement).offsetHeight));

  await expect(card).toHaveCSS('animation-name', 'auth-card-in');
  await expect(card).toHaveCSS('max-width', '432px');
  await fillRegistration(page);
  await expect(stage).toHaveAttribute('data-stage', 'contest');
  await expect(stage).toHaveCSS('animation-name', 'auth-stage-in');
  await expect(stage).toHaveCSS('--auth-stage-offset', '0.75rem');
  await expect(card).toHaveCSS('max-width', '720px');
  await expect.poll(contentFits).toBeLessThanOrEqual(1);

  await page.getByRole('button', { name: 'Personalizado' }).click();
  await page.getByLabel('Nome do concurso').fill('Concurso de TI');
  await expect(page.locator('.auth-contest-panel')).toHaveCSS('animation-name', 'auth-title-in');
  await expect.poll(contentFits).toBeLessThanOrEqual(1);

  await page.getByRole('button', { name: 'Voltar' }).click();
  await expect(stage).toHaveAttribute('data-stage', 'account');
  await expect(stage).toHaveCSS('--auth-stage-offset', '-0.75rem');
  await expect(card).toHaveCSS('max-width', '432px');
  await expect(page.getByLabel('Seu nome completo')).toHaveValue('Maria Oliveira');
  await expect.poll(contentFits).toBeLessThanOrEqual(1);
});

test('respeita movimento reduzido e mantém o cadastro acessível no celular', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/');
  await expect(page.locator('.auth-stage')).toHaveCSS('animation-name', 'none');
  await fillRegistration(page);
  await expect(page.locator('.auth-stage')).toHaveCSS('animation-name', 'none');
  await expect(page.getByRole('button', { name: 'Voltar' })).toBeVisible();
  expect(await page.locator('main').evaluate(element => element.scrollWidth)).toBeLessThanOrEqual(360);
});
