import { button, expect, navigate, test } from './workspace';

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });

test('navegação móvel, menu completo e animação do diálogo', async ({ workspace: page }) => {
  await page.getByRole('link', { name: 'Agenda', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Calendário', exact: true })).toBeVisible();
  await button(page, 'Abrir menu completo').click();
  await navigate(page, 'Questões');
  await button(page, 'Registrar questões').first().click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS('animation-name', 'dialog-in');
  await expect(dialog).toHaveCSS('animation-duration', '0.2s');
  await page.setViewportSize({ width: 740, height: 320 });
  await expect(dialog.getByRole('combobox', { name: 'Disciplina', exact: true })).toBeVisible();
  const lastButton = dialog.getByRole('button').last();
  await lastButton.scrollIntoViewIfNeeded();
  await expect(lastButton).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(740);
});

test('todas as telas cabem no celular e em paisagem', async ({ workspace: page }) => {
  test.setTimeout(90000);
  for (const [label, heading] of [
    ['Calendário', 'Calendário'], ['Ciclo de estudos', 'Ciclo de estudos'],
    ['Estudar agora', 'Estudar agora'], ['Questões', 'Banco de questões'],
    ['Caderno de erros', 'Caderno de erros'], ['Revisões', 'Revisões espaçadas'],
    ['Simulados', 'Simulados'], ['Disciplinas e conteúdos', 'Disciplinas e conteúdos'],
    ['Desempenho', 'Desempenho'], ['Configurações', 'Configurações e metas'], ['Visão geral', 'Visão geral'],
  ]) {
    await button(page, 'Abrir menu completo').click();
    await navigate(page, label);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    if (label === 'Visão geral') {
      await page.getByText('Constância e regras de XP', { exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Penalidades' })).toBeVisible();
    }
    for (const [width, height] of [[320, 640], [360, 800], [390, 844], [768, 1024], [740, 360]]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(() => document.fonts.ready);
      const main = page.getByRole('main');
      const overflow = await main.evaluate(root =>
        [root, ...root.querySelectorAll('*')]
          .filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 2)
          .filter(el => el === root || getComputedStyle(el).overflowX === 'visible')
          .filter(el => !el.matches('ol[aria-label="Próximos estudos do ciclo"]'))
          .map(el => el.outerHTML.slice(0, 120)),
      );
      expect.soft(overflow, `${label} em ${width}px`).toEqual([]);
      const nav = page.getByRole('navigation', { name: 'Acesso rápido mobile' });
      const content = await main.boundingBox();
      expect(content!.y).toBe(0);
      expect(content!.y + content!.height).toBeLessThanOrEqual((await nav.boundingBox())!.y);
    }
  }
});

test('Mais reúne tema, perfil e saída sem barra superior', async ({ workspace: page }) => {
  await expect(button(page, 'Editar perfil')).toBeHidden();
  await button(page, 'Abrir menu completo').click();
  await expect(button(page, 'Sair da conta')).toBeVisible();
  const theme = button(page, 'Modo escuro');
  const previous = await theme.getAttribute('aria-pressed');
  await theme.click();
  await expect(theme).toHaveAttribute('aria-pressed', String(previous !== 'true'));
  await button(page, 'Editar perfil').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(theme).toHaveAttribute('aria-pressed', String(previous !== 'true'));
  await expect(button(page, 'Editar perfil')).toBeVisible();
});

test('atalho Estudar mantém o cronômetro visível fora da sessão', async ({ workspace: page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const study = page.getByRole('link', { name: 'Estudar', exact: true });
  await study.click();
  await button(page, 'Iniciar sessão avulsa').click();
  const adHoc = page.getByRole('dialog', { name: 'Iniciar sessão avulsa' });
  await expect(adHoc).toBeVisible();
  await button(adHoc, 'Começar a estudar').click();
  await expect(adHoc).toBeHidden();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByRole('link', { name: 'Agenda', exact: true }).click();
  await expect(study).toContainText(/\d{2}:\d{2}:\d{2}/);
  expect(await study.locator('span').first().evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await study.click();
  await expect(page.getByRole('timer')).toBeVisible();
});
