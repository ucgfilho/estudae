import { expect, test as base } from '@playwright/test';
import { button, navigate, test as workspaceTest } from './workspace';

base('mantém EntryLoading até finalizar inicialização pós-login e exibe feedback visual sem "Abrindo painel..." ao clicar em concurso', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));

  let releaseContests!: () => void;
  const contestsGate = new Promise<void>((resolve) => {
    releaseContests = resolve;
  });
  let interceptContests = true;

  await page.route('**/api/study-data/contests', async (route) => {
    if (interceptContests) {
      interceptContests = false;
      await contestsGate;
    }
    await route.continue();
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Acesse sua conta' })).toBeVisible();

  await page.locator('[name=email]').fill('estudante@example.test');
  await page.locator('[name=password]').fill(process.env.E2E_SEED_PASSWORD ?? '');
  await page.getByRole('button', { name: /entrar na plataforma/i }).click();

  // Item 1: durante o carregamento pós-login, exibe EntryLoading e NÃO renderiza contest-selector-screen
  await expect(page.getByText('Carregando ambiente de estudos do estudaê...')).toBeVisible();
  await expect(page.getByTestId('contest-selector-screen')).toHaveCount(0);

  // Libera o carregamento e verifica que a tela de seleção aparece pronta
  releaseContests();
  await expect(page.getByTestId('contest-selector-screen')).toBeVisible();
  await expect(page.getByText('Carregando ambiente de estudos do estudaê...')).toHaveCount(0);

  // Cria um segundo concurso para testar o esmaecimento/desabilitação do outro card
  await page.getByTestId('new-contest-card-button').click();
  await page.getByRole('textbox', { name: /nome do concurso/i }).fill('Concurso Secundário E2E');
  await button(page, 'Continuar').click();
  await button(page, 'Criar concurso').click();
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();

  // Abre a tela de seleção de concursos novamente
  await page.getByTestId('sidebar-switch-contest-button').click();
  await expect(page.getByTestId('contest-selector-screen')).toBeVisible();

  const cards = page.locator('[data-testid^="contest-card-"]:not([data-testid^="contest-card-spinner-"])');
  await expect(cards).toHaveCount(2);

  const firstCard = cards.nth(0);
  const secondCard = cards.nth(1);
  const beforeBox = await firstCard.boundingBox();
  expect(beforeBox).not.toBeNull();

  // Segura a busca de dados durante o clique para inspecionar o estado de loading do card
  let releaseSwitch!: () => void;
  const switchGate = new Promise<void>((resolve) => {
    releaseSwitch = resolve;
  });
  let holdSwitch = true;
  await page.route('**/api/study-data', async (route) => {
    if (holdSwitch && route.request().method() === 'GET') {
      holdSwitch = false;
      await switchGate;
    }
    await route.continue();
  });

  await firstCard.click();

  // Item 2: sem texto "Abrindo painel...", com aria-busy, spinner animado, ring/shadow e demais cards desabilitados/esmaecidos
  await expect(firstCard).toHaveAttribute('aria-busy', 'true');
  await expect(firstCard).toBeDisabled();
  await expect(page.getByText(/abrindo painel/i)).toHaveCount(0);

  const spinner = firstCard.locator('[data-testid^="contest-card-spinner-"]');
  await expect(spinner).toBeVisible();
  await expect(spinner).toHaveClass(/animate-spin/);

  await expect(firstCard).toHaveCSS('background-color', 'rgb(214, 227, 255)');
  const duringShadow = await firstCard.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(duringShadow).not.toBe('none');

  // Geometria sem layout shift
  const duringBox = await firstCard.boundingBox();
  expect(duringBox).not.toBeNull();
  expect(Math.abs((duringBox?.width ?? 0) - (beforeBox?.width ?? 0))).toBeLessThanOrEqual(1);
  expect(Math.abs((duringBox?.height ?? 0) - (beforeBox?.height ?? 0))).toBeLessThanOrEqual(1);

  // Demais cards desabilitados e esmaecidos
  await expect(secondCard).toBeDisabled();
  await expect(secondCard).toHaveCSS('opacity', '0.5');
  await expect(page.getByTestId('new-contest-card-button')).toBeDisabled();

  releaseSwitch();
  await expect(page.getByRole('heading', { name: 'Visão geral' })).toBeVisible();
  expect(errors).toEqual([]);
});

workspaceTest('navega entre etapas de Simulados preservando dados e valida hover da alternativa marcada nos temas claro e escuro', async ({ workspace: page }) => {
  await navigate(page, 'Simulados');
  await expect(page.getByRole('heading', { name: 'Simulados', level: 1 })).toBeVisible();

  // Etapa 1: preencher todos os campos
  await page.getByText(/prefere colar ou corrigir o gabarito/i).click();
  await page.getByLabel(/gabarito \(texto\)/i).fill('1 A\n2 B\n3 C');
  await expect(page.getByText(/3 questões identificadas/i)).toBeVisible();

  await page.getByLabel(/nome do simulado/i).fill('Simulado E2E Navegação');
  const dateField = page.getByLabel(/data do simulado/i);
  await dateField.fill('20/11/2026');

  await page.getByRole('combobox', { name: /alternativas por questão/i }).click();
  await page.getByRole('option', { name: '4 alternativas (A–D)' }).click();

  await page.getByText(/opcional: informar as disciplinas/i).click();
  await button(page, 'Adicionar faixa').click();

  await button(page, 'Gerar folha de respostas').click();
  await expect(page.getByRole('heading', { name: /marque suas respostas/i })).toBeVisible();

  // Item 4: valida feedback visual, geometria fixa e computed background-color no :hover da alternativa marcada (tema claro)
  const q1Row = page.getByTestId('question-row-1');
  const q1OptionA = q1Row.locator('label').nth(0);
  const q1BubbleA = q1OptionA.locator('span[data-selected]');

  const boxBeforeSelect = await q1BubbleA.boundingBox();
  await q1OptionA.click();

  await expect(q1BubbleA).toHaveAttribute('data-selected', 'true');
  await expect(q1Row).toHaveAttribute('data-answered', 'true');
  await expect(page.getByTestId('question-marked-1')).toHaveCSS('opacity', '1');

  // Com o mouse fora da bolha: bg-brand (#1e40af)
  await page.mouse.move(0, 0);
  await expect(q1BubbleA).toHaveCSS('background-color', 'rgb(30, 64, 175)');
  await expect(q1BubbleA).toHaveCSS('color', 'rgb(255, 255, 255)');

  // No :hover da alternativa marcada: hover:bg-primary-hover (#1e3a8a), nunca surface-muted
  await q1BubbleA.hover();
  await expect(q1BubbleA).toHaveCSS('background-color', 'rgb(30, 58, 138)');
  await expect(q1BubbleA).toHaveCSS('color', 'rgb(255, 255, 255)');

  const boxDuringHover = await q1BubbleA.boundingBox();
  expect(Math.abs((boxDuringHover?.width ?? 0) - (boxBeforeSelect?.width ?? 0))).toBeLessThanOrEqual(1);
  expect(Math.abs((boxDuringHover?.height ?? 0) - (boxBeforeSelect?.height ?? 0))).toBeLessThanOrEqual(1);

  // Valida também no tema escuro
  await page.getByRole('button', { name: 'Modo escuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await q1BubbleA.hover();
  await expect(q1BubbleA).toHaveCSS('background-color', 'rgb(52, 85, 200)');
  await expect(q1BubbleA).toHaveCSS('color', 'rgb(255, 255, 255)');
  await page.getByRole('button', { name: 'Modo escuro' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

  // Marca Q2 = C
  await page.getByTestId('question-row-2').locator('label').nth(2).click();

  // Item 3: Voltar da Etapa 2 para Etapa 1 preservando todos os campos
  await button(page, 'Voltar').click();
  await expect(page.getByLabel(/nome do simulado/i)).toHaveValue('Simulado E2E Navegação');
  await expect(page.getByLabel(/data do simulado/i)).toHaveValue('20/11/2026');
  await expect(page.getByLabel(/gabarito \(texto\)/i)).toHaveValue('1 A\n2 B\n3 C');
  await expect(page.getByLabel(/^da questão/i)).toHaveValue('1');

  // Edita título na Etapa 1 e clica em Avançar preservando respostas marcadas
  await page.getByLabel(/nome do simulado/i).fill('Simulado E2E Atualizado');
  await button(page, 'Avançar').click();

  await expect(page.getByRole('heading', { name: /marque suas respostas/i })).toBeVisible();
  await expect(page.getByText('Simulado E2E Atualizado')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Questão 1 alternativa A' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Questão 2 alternativa C' })).toBeChecked();

  // Marca Q3 = C e envia para Etapa 3
  await page.getByTestId('question-row-3').locator('label').nth(2).click();
  await button(page, 'Enviar respostas').click();
  await expect(page.getByTestId('exam-result')).toBeVisible();

  // Volta Etapa 3 -> Etapa 2 -> Etapa 1 e avança Etapa 1 -> Etapa 2 -> Etapa 3
  await button(page, 'Voltar').click();
  await expect(page.getByRole('heading', { name: /marque suas respostas/i })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Questão 1 alternativa A' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Questão 3 alternativa C' })).toBeChecked();

  await button(page, 'Voltar').click();
  await expect(page.getByLabel(/nome do simulado/i)).toHaveValue('Simulado E2E Atualizado');

  await button(page, 'Avançar').click();
  await expect(page.getByRole('heading', { name: /marque suas respostas/i })).toBeVisible();
  await button(page, 'Avançar').click();
  await expect(page.getByTestId('exam-result')).toBeVisible();
});
