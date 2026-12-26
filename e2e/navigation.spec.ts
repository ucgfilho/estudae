import { randomUUID } from 'node:crypto';
import { button, expect, navigate, test } from './workspace';

test('login, senha visível, perfil e encerramento da sessão', async ({ page }) => {
  const seedPassword = process.env.E2E_SEED_PASSWORD;
  if (!seedPassword) throw new Error('E2E_SEED_PASSWORD ausente');
  await page.goto('/');
  await page.locator('[name=email]').fill('estudante@example.test');
  await page.locator('[name=password]').fill(seedPassword);
  await button(page, 'Mostrar senha').click();
  await expect(page.locator('[name=password]')).toHaveAttribute('type', 'text');
  await button(page, 'Ocultar senha').click();
  await button(page, 'Entrar na plataforma').click();
  await page.getByTestId('selector-profile-button').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('textbox', { name: 'Nome', exact: true }).fill('Perfil atualizado');
  await button(dialog, 'Salvar').click();
  await expect(page.getByTestId('selector-profile-button')).toContainText('Perfil atualizado');
  await button(page, 'Sair').click();
  await expect(button(page, 'Entrar na plataforma')).toBeVisible();
});

test('menu principal abre todas as telas e identifica o destino ativo', async ({ workspace: page }) => {
  await button(page, 'Recolher barra lateral').click();
  await expect(button(page, 'Expandir barra lateral')).toHaveAttribute('aria-expanded', 'false');
  await button(page, 'Expandir barra lateral').click();
  for (const [label, heading] of [
    ['Calendário', 'Calendário'], ['Ciclo de estudos', 'Ciclo de estudos'],
    ['Estudar agora', 'Estudar agora'], ['Questões', 'Banco de questões'],
    ['Caderno de erros', 'Caderno de erros'], ['Revisões', 'Revisões espaçadas'],
    ['Simulados', 'Simulados'], ['Disciplinas e conteúdos', 'Disciplinas e conteúdos'],
    ['Desempenho', 'Desempenho'], ['Configurações', 'Configurações e metas'], ['Visão geral', 'Visão geral'],
  ]) {
    await navigate(page, label);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(heading);
    const skip = page.getByRole('link', { name: 'Pular para o conteúdo principal' });
    await skip.focus();
    await skip.press('Enter');
    await expect(page.getByRole('main')).toBeFocused();
    await expect(page.locator('#sidebar-links [aria-current=page]')).toHaveAccessibleName(label);
  }
});

test('hover de ação, foco por teclado e tema', async ({ page }) => {
  await page.goto('/');
  const panel = page.locator('.auth-access-inner');
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    // A entrada animada pode deslocar o painel nos primeiros frames.
    await expect.poll(async () => {
      const box = await panel.boundingBox();
      if (!box) return Infinity;
      return Math.max(Math.abs(box.x + box.width / 2 - width / 2), Math.abs(box.y + box.height / 2 - 450));
    }).toBeLessThanOrEqual(0.5);
  }
  const submit = button(page, 'Entrar na plataforma');
  await submit.hover();
  await expect(submit).toHaveCSS('translate', 'none');
  const nameField = page.locator('[name=name]');
  const reveal = page.locator('fieldset.auth-reveal').first();
  const loginTab = page.getByRole('tab', { name: 'Já tenho conta' });
  const registerTab = page.getByRole('tab', { name: 'Cadastrar conta' });
  await expect(nameField).toBeDisabled();
  await expect(reveal).toHaveCSS('height', '0px');
  await registerTab.click();
  await expect(reveal).toHaveCSS('transition-duration', '0.28s');
  await expect(nameField).toBeEnabled();
  await loginTab.click();
  await expect(nameField).toBeDisabled();
  await expect(reveal).toHaveCSS('height', '0px');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(reveal).toHaveCSS('transition-duration', '0s');
  await expect(submit).toHaveCSS('translate', 'none');
  const tab = loginTab;
  await tab.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Cadastrar conta' })).toBeFocused();
  const theme = button(page, 'Modo escuro');
  const before = await page.locator('html').getAttribute('data-theme');
  await theme.click();
  const selected = before === 'dark' ? 'light' : 'dark';
  await expect(page.locator('html')).toHaveAttribute('data-theme', selected);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', selected);
});

test('credenciais inválidas e validação do cadastro preservam o formulário', async ({ page }) => {
  await page.goto('/');
  await page.locator('[name=email]').fill('ausente@example.test');
  await page.locator('[name=password]').fill(randomUUID());
  await button(page, 'Entrar na plataforma').click();
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('tab', { name: 'Cadastrar conta' }).click();
  await page.locator('[name=name]').fill('Estudante');
  const registrationEmail = `cadastro-${randomUUID()}@example.test`;
  await page.locator('[name=email]').fill(registrationEmail);
  const registrationPassword = randomUUID();
  await page.locator('[name=password]').fill(registrationPassword);
  await page.locator('[name=confirmPassword]').fill(randomUUID());
  await button(page, 'Próximo').click();
  await expect(page.getByRole('alert')).toContainText('As senhas digitadas não conferem');
  await page.locator('[name=confirmPassword]').fill(registrationPassword);
  await button(page, 'Próximo').click();

  const heading = page.getByRole('heading', { name: 'Escolha seu concurso' });
  const finish = button(page, 'Criar conta e iniciar meu ciclo');
  await expect(heading).toBeFocused();
  await expect(finish).toBeDisabled();
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }

  await page.getByRole('searchbox', { name: 'Buscar no catálogo' }).fill('Concurso fictício');
  await expect(page.getByRole('status')).toContainText('Nenhum concurso encontrado');
  await button(page, 'Personalizado').click();
  await expect(page.getByLabel('Nome do concurso')).toHaveValue('Concurso fictício');

  await page.route('**/api/study-data/workspace', route => route.fulfill({ status: 503 }), { times: 1 });
  await finish.click();
  await expect(page.getByRole('alert')).toContainText('O servidor não confirmou a criação do concurso');
  await expect(heading).toBeVisible();
  await finish.click();
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
});
