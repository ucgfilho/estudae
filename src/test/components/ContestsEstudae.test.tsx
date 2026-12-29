import { describe, it, expect, beforeEach, vi, afterEach } from "vitest";
import { act, render, screen, fireEvent, waitFor } from "@testing-library/react";
import App from "../../App";
import { AuthScreen } from "../../screens/AuthScreen";
import { ContestSelectorScreen } from "../../screens/ContestSelectorScreen";
import { ToastProvider } from "../../components/ui/Toast";
import { resetDatabase } from "../../db/db";
import {
  setAuthSession,
  TEST_LOCAL_SESSION_ID,
  type AuthSessionDto,
} from "../../services/auth";
import { parseEditalVerticalizado } from "../../domain/contests";
import { previewCycle } from '../../domain/schedule';
import { DEFAULT_SETTINGS } from '../../db/seed';
import * as contestsService from "../../services/contests";
import {
  createAndActivateContest,
  getUserContests,
  type UserContestProfile,
} from "../../services/contests";

const REAL_SESSION: AuthSessionDto = {
  sessionId: "real-jwt-session-token",
  expiresIn: 86400,
  user: {
    id: "user-estudae-1",
    name: "Candidata Estudaê",
    email: "candidata@estudae.com.br",
    createdAt: new Date().toISOString(),
  },
};

const TEST_SESSION: AuthSessionDto = {
  sessionId: TEST_LOCAL_SESSION_ID,
  expiresIn: 86400,
  user: {
    id: "user-test-1",
    name: "Candidato Teste",
    email: "candidato@teste.com",
    createdAt: new Date().toISOString(),
  },
};

describe("estudaê — Multi-Concursos, Edital Verticalizado e Perfis Estilo Netflix", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    setAuthSession(null);
    await resetDatabase();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("utiliza o mesmo fundo da seleção de concursos na tela de autenticação", () => {
    render(<AuthScreen onAuthenticated={() => {}} onRegistrationPending={() => {}} />);

    const authScreen = screen.getByRole("main");
    expect(authScreen).toHaveClass("contest-selector-screen", "relative", "isolate", "overflow-hidden");
    expect(authScreen.querySelector(".contest-selector-glow-primary")).toHaveAttribute("aria-hidden", "true");
    expect(authScreen.querySelector(".contest-selector-glow-secondary")).toHaveAttribute("aria-hidden", "true");
  });

  it("exibe o catálogo depois dos dados pessoais e libera o edital ao selecionar um concurso", () => {
    render(<AuthScreen onAuthenticated={() => {}} onRegistrationPending={() => {}} />);
    fireEvent.click(screen.getByRole("tab", { name: /cadastrar conta/i }));

    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    const fields = [
      [/seu nome completo/i, "Maria Oliveira"],
      [/e-mail/i, "maria@example.test"],
      [/^senha/i, "aula-segura-123"],
      [/confirmar senha/i, "aula-segura-123"],
    ] as const;
    for (const [label, value] of fields) {
      fireEvent.change(screen.getByLabelText(label), { target: { value } });
    }

    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.getByRole("heading", { name: "Escolha seu concurso" })).toHaveFocus();
    expect(screen.queryByTestId("edital-upload-unlocked")).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "policia federal" } });
    fireEvent.click(screen.getByRole("radio", { name: /Polícia Federal.*Agente/i }));
    fireEvent.click(screen.getByText("Adicionar edital (opcional)"));
    expect(screen.getByTestId("edital-upload-unlocked")).toBeVisible();
    expect(screen.getByText(/Edital verticalizado: Polícia Federal/i)).toBeVisible();

    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByLabelText(/seu nome completo/i)).toHaveValue("Maria Oliveira");
    fireEvent.click(screen.getByRole("button", { name: "Próximo" }));
    expect(screen.getByRole("radio", { name: /Polícia Federal.*Agente/i })).toBeChecked();
  });

  it("cria ciclo contínuo com assuntos do edital verticalizado enviado pelo usuário", () => {
    const customEditalText = `
Direito Constitucional:
1. Direitos e Garantias Fundamentais
2. Organização do Estado e dos Poderes

Contabilidade Geral:
1. Patrimônio, Ativo, Passivo e Patrimônio Líquido
2. Demonstração do Resultado do Exercício (DRE)

Tecnologia da Informação e Ciência de Dados:
1. Bancos de Dados Relacionais e SQL
2. Aprendizado de Máquina e Redes Neurais
3. Segurança da Informação e Criptografia
`;

    const parsed = parseEditalVerticalizado(customEditalText, "rfb-auditor");
    expect(parsed.disciplines.length).toBe(3);
    expect(parsed.topics.length).toBe(7);

    const cycle = previewCycle({ ...parsed, sessions: [], questionLogs: [], errorNotes: [], settings: DEFAULT_SETTINGS }, 20);
    expect(cycle.length).toBe(20);
    expect(cycle.every(activity => parsed.topics.some(t => t.id === activity.topic?.id))).toBe(true);
    expect(cycle.some(activity => activity.topic?.title.includes('Aprendizado de Máquina'))).toBe(true);
  });

  it("entra direto no dashboard ao restaurar sessão e abre a seleção de concursos pelo botão Trocar concurso", async () => {
    setAuthSession(REAL_SESSION);

    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /visão geral/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("sidebar-switch-contest-button"));

    const selectorScreen = await screen.findByTestId("contest-selector-screen");
    expect(selectorScreen).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /qual concurso (vamos|você vai) estudar agora\?/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("new-contest-card-button")).toBeInTheDocument();

    const defaultCard = screen.getByTestId("contest-card-default");
    fireEvent.click(defaultCard);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /visão geral/i }),
      ).toBeInTheDocument();
    });
  });

  it('exibe a opção "Novo concurso" no painel lateral esquerdo e permite criar múltiplos concursos na conta', async () => {
    setAuthSession(TEST_SESSION);
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /visão geral/i }),
      ).toBeInTheDocument();
    });

    // Verifica que a marca "estudaê" e o botão de trocar de concurso estão presentes na barra lateral esquerda
    expect(
      screen.getByRole("complementary", { name: /navegação principal/i }),
    ).toBeInTheDocument();
    const switchContestBtn = screen.getByTestId("sidebar-switch-contest-button");
    expect(switchContestBtn).toBeInTheDocument();

    // Cria um segundo concurso para o usuário
    await createAndActivateContest({
      templateId: "bb-ti",
      editalText:
        "Língua Portuguesa:\n1. Interpretação de textos\nConhecimentos Bancários:\n1. Sistema Financeiro Nacional",
      editalFileName: "edital-bb.txt",
    });

    const allContests = getUserContests();
    expect(allContests.length).toBe(2);
    expect(allContests.some((c) => c.templateId === "bb-ti")).toBe(true);
  });

  it("cria um concurso pelo nome em duas etapas e desabilita a criação no limite", async () => {
    setAuthSession(TEST_SESSION);
    await createAndActivateContest({ templateId: "bb-ti" });
    render(<ToastProvider><ContestSelectorScreen onSelectContest={() => {}} /></ToastProvider>);

    const addContest = await screen.findByRole("button", { name: /novo concurso/i });
    await waitFor(() => expect(addContest).toBeEnabled());
    fireEvent.click(addContest);

    const name = await screen.findByRole("textbox", { name: /nome do concurso/i });
    expect(screen.queryByTestId("contest-dropdown-trigger")).not.toBeInTheDocument();
    fireEvent.change(name, { target: { value: "Tribunal Regional de Tecnologia e Administração" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(screen.getByRole("heading", { name: "Edital verticalizado" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByRole("textbox", { name: /nome do concurso/i })).toHaveValue(
      "Tribunal Regional de Tecnologia e Administração",
    );
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    fireEvent.click(screen.getByRole("button", { name: "Criar concurso" }));
    await waitFor(() => expect(getUserContests()).toHaveLength(3));

    expect(await screen.findByRole("button", { name: /novo concurso/i })).toBeDisabled();
    expect(screen.getByText(/você atingiu o limite de 3 concursos/i)).toBeInTheDocument();
    await expect(createAndActivateContest({ templateId: "bb-ti" })).rejects.toThrow(/limite de 3/);
  });

  it("permite abrir o modal de editar perfil pelo header e atualizar nome e foto do usuário", async () => {
    setAuthSession(TEST_SESSION);
    render(<App />);

    await waitFor(() => {
      expect(
        screen.getByRole("heading", { name: /visão geral/i }),
      ).toBeInTheDocument();
    });

    const profileBtn = screen.getByTestId("header-profile-button");
    expect(profileBtn).toBeInTheDocument();
    expect(profileBtn).toHaveTextContent("Candidato Teste");

    fireEvent.click(profileBtn);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toBeInTheDocument();

    const nameInput = screen.getByDisplayValue("Candidato Teste");
    fireEvent.change(nameInput, { target: { value: "Maria Aprovada" } });

    const fileInput = screen.getByTestId(
      "avatar-file-input",
    ) as HTMLInputElement;
    const fakePng = new File([new Uint8Array([137, 80, 78, 71])], "foto.png", {
      type: "image/png",
    });
    fireEvent.change(fileInput, { target: { files: [fakePng] } });

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: /trocar foto/i }),
      ).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /^salvar$/i }));

    await waitFor(() => {
      expect(screen.getByTestId("header-profile-button")).toHaveTextContent(
        "Maria Aprovada",
      );
    });
  });

  it("mostra os campos de cadastro conforme o modo selecionado", () => {
    render(<AuthScreen onAuthenticated={() => {}} onRegistrationPending={() => {}} />);

    expect(screen.queryByRole("textbox", { name: /seu nome completo/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /cadastrar conta/i }));
    const nameInput = screen.getByRole("textbox", { name: /seu nome completo/i });
    expect(nameInput).toBeRequired();
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /já tenho conta/i }));
    expect(screen.queryByRole("textbox", { name: /seu nome completo/i })).not.toBeInTheDocument();
    expect(nameInput).toBeDisabled();
  });

  it("aplica feedback visual imediato sem texto 'Abrindo painel...' e desabilita os demais cards ao clicar em um concurso", async () => {
    setAuthSession(TEST_SESSION);
    const secondContest = await createAndActivateContest({ templateId: "bb-ti" });
    const contests = getUserContests();
    const firstContest = contests.find((c) => c.id !== secondContest.id)!;

    let resolveSwitch!: (profile: UserContestProfile) => void;
    const switchPromise = new Promise<UserContestProfile>((resolve) => {
      resolveSwitch = resolve;
    });
    vi.spyOn(contestsService, "switchActiveContest").mockReturnValue(switchPromise);
    const onSelect = vi.fn();

    render(
      <ToastProvider>
        <ContestSelectorScreen onSelectContest={onSelect} />
      </ToastProvider>,
    );

    const clickedCard = screen.getByTestId(`contest-card-${firstContest.id}`);
    const otherCard = screen.getByTestId(`contest-card-${secondContest.id}`);
    const newContestCard = screen.getByTestId("new-contest-card-button");

    fireEvent.click(clickedCard);

    expect(screen.queryByText(/abrindo painel/i)).not.toBeInTheDocument();
    expect(clickedCard).toHaveAttribute("aria-busy", "true");
    expect(clickedCard).toBeDisabled();
    expect(clickedCard).toHaveClass("bg-primary-soft", "ring-2", "ring-inset", "ring-primary", "shadow-md");
    const spinner = screen.getByTestId(`contest-card-spinner-${firstContest.id}`);
    expect(spinner).toHaveClass("animate-spin");

    expect(otherCard).toHaveAttribute("aria-busy", "false");
    expect(otherCard).toBeDisabled();
    expect(otherCard).toHaveClass("opacity-50");
    expect(otherCard.querySelector(".group-hover\\:text-primary")).toBeNull();
    expect(newContestCard).toBeDisabled();
    expect(newContestCard.querySelector(".group-hover\\:bg-primary\\/15")).toBeNull();
    expect(newContestCard.querySelector(".group-hover\\:text-primary")).toBeNull();
    expect(screen.getByTestId("selector-profile-button")).toBeDisabled();

    await act(async () => {
      resolveSwitch(firstContest);
    });

    await waitFor(() => expect(onSelect).toHaveBeenCalledWith(firstContest));
  });
});
