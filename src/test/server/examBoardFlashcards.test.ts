import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateErrorNoteFlashcards } from '../../../server/services/ErrorNoteFlashcardGenerator';
import { getExamBoardContext } from '../../../server/services/ExamBoardResearch';
import { verifyFlashcards } from '../../../server/services/FlashcardVerifier';
import type { StudyWorkspaceDto } from '../../../server/dtos/study-data.dto';
import { EXAM_BOARDS, selectedExamBoard } from '../../domain/examBoards';
import { DEFAULT_SETTINGS } from '../../db/seed';
import { createAppContainer } from '../../../server/container';
import { handleApiRequest } from '../../../server/app';
import { createHttpTestClient } from './httpTestClient';

const explanation = 'Busca binária exige elementos ordenados.';
const input = { explanation, existingStatements: [] };
const context = { board: 'FGV', discipline: 'Algoritmos', topic: 'Busca binária' };
const card = { statement: 'A busca binária exige elementos ordenados.', answer: 'certo' as const, explanation: 'O algoritmo exige ordenação.' };
const observation = 'A banca explora confusões entre requisitos e propriedades do algoritmo.';
const source = 'https://example.org/provas';
const generated = (value: unknown) => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(value) }] } }] });
const researched = () => Response.json({ candidates: [{
  finishReason: 'STOP',
  content: { parts: [{ text: observation }] },
  groundingMetadata: {
    webSearchQueries: ['FGV busca binária provas', 'FGV busca binária pegadinhas'],
    groundingChunks: [{ web: { uri: source } }],
    groundingSupports: [{ segment: { text: observation }, groundingChunkIndices: [0] }],
  },
}] });
const reviewed = (verdict = 'certo') => generated({ reviews: [{ index: 0, verdict, explanationSupported: true, evidence: explanation }] });

describe('Personalização dos flashcards por banca', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('oferece 20 bancas únicas e reconhece a ausência de seleção', () => {
    expect(EXAM_BOARDS).toHaveLength(20);
    expect(new Set(EXAM_BOARDS).size).toBe(20);
    expect(selectedExamBoard('Qualquer Banca')).toBe('');
    expect(selectedExamBoard('')).toBe('');
    expect(selectedExamBoard('  FGV  ')).toBe('FGV');
  });

  it('obtém a banca oficial do workspace e não do corpo da requisição', () => {
    const workspace = {
      settings: [{ ...DEFAULT_SETTINGS, contestExamBoard: 'FGV' }],
      errorNotes: [{ id: 'note', disciplineId: 'd', topicId: 't' }],
      disciplines: [{ id: 'd', name: 'Algoritmos' }],
      topics: [{ id: 't', disciplineId: 'd', title: 'Busca binária' }],
    } as StudyWorkspaceDto;
    expect(getExamBoardContext(workspace, { noteId: 'note', board: 'Cesgranrio' })).toEqual(context);
    expect(getExamBoardContext(workspace, { noteId: 'other' })).toEqual({ board: 'FGV', discipline: undefined, topic: undefined });
    expect(getExamBoardContext({ ...workspace, settings: [{ ...DEFAULT_SETTINGS, contestExamBoard: '' }] }, { board: 'FGV' })).toBeUndefined();
  });

  it('pesquisa na web antes de gerar, usa somente observações com fontes e revisa os cartões pela anotação', async () => {
    const mock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(researched())
      .mockResolvedValueOnce(generated({ cards: [card] }))
      .mockResolvedValueOnce(reviewed());
    vi.stubGlobal('fetch', mock);
    expect(await generateErrorNoteFlashcards(input, 'key', undefined, undefined, context)).toEqual([card]);
    expect(mock).toHaveBeenCalledTimes(3);
    expect(mock.mock.calls.every(([url]) => String(url).includes('/gemini-helium:'))).toBe(true);
    const payloads = mock.mock.calls.map(([, request]) => JSON.parse(String(request?.body)));
    expect(payloads[0].generationConfig.thinkingConfig.thinkingLevel).toBe('MEDIUM');
    expect(payloads[1].generationConfig.thinkingConfig.thinkingLevel).toBe('LOW');
    expect(payloads[2].generationConfig.thinkingConfig.thinkingLevel).toBe('LOW');
    expect(payloads[0].tools).toEqual([{ google_search: {} }]);
    expect(JSON.parse(payloads[0].contents[0].parts[0].text)).toEqual({ ...context, explanation });
    expect(payloads[0].systemInstruction.parts[0].text).toMatch(/pegadinhas/);
    expect(payloads[1].tools).toBeUndefined();
    expect(payloads[1].systemInstruction.parts[0].text).not.toContain('no estilo Cebraspe');
    expect(JSON.parse(payloads[1].contents[0].parts[0].text)).toEqual({ ...input, examBoard: context, boardResearch: [{ observation, sources: [source] }] });
    expect(JSON.parse(payloads[2].contents[0].parts[0].text)).toEqual({ source: explanation, items: [{ index: 0, statement: card.statement, explanation: card.explanation }] });
  });

  it('continua no fluxo original sem pesquisa se nenhuma banca foi definida', async () => {
    const mock = vi.fn<typeof fetch>().mockResolvedValueOnce(generated({ cards: [card] })).mockResolvedValueOnce(reviewed());
    vi.stubGlobal('fetch', mock);
    expect(await generateErrorNoteFlashcards({ ...input, examBoard: 'FGV' }, 'key')).toEqual([card]);
    expect(mock).toHaveBeenCalledTimes(2);
    const payload = JSON.parse(String(mock.mock.calls[0][1]?.body));
    expect(payload.tools).toBeUndefined();
    expect(JSON.parse(payload.contents[0].parts[0].text)).toEqual(input);
  });

  it('usa pesquisa pública em HTTPS quando o google_search nativo retorna 429 e valida estritamente as URLs', async () => {
    const fetchedUrl = 'https://blog.grancursosonline.com.br/perfil-banca-fgv/';
    const privateText = 'Anotação privada secreta do aluno sobre busca binária exige elementos ordenados.';
    const privateInput = { explanation: privateText, existingStatements: [] };
    const geminiCalls: { url: string; body: Record<string, unknown> }[] = [];
    const externalUrls: string[] = [];

    const mock = vi.fn<typeof fetch>().mockImplementation(async (url, request) => {
      const target = String(url);
      if (target.startsWith('https://generativelanguage.googleapis.com/')) {
        const body = JSON.parse(String(request?.body)) as Record<string, unknown>;
        geminiCalls.push({ url: target, body });
        if (geminiCalls.length === 1) {
          return Response.json({ error: { status: 'RESOURCE_EXHAUSTED' } }, { status: 429 });
        }
        if (geminiCalls.length === 2) {
          return generated({
            observations: [
              { observation, sources: [fetchedUrl, 'https://inventada.invalid/fake'] },
              { observation: 'Curta', sources: [fetchedUrl] },
              { observation: 'Observação sem fonte válida deve ser descartada.', sources: ['https://outra-inventada.invalid'] },
            ],
          });
        }
        if (geminiCalls.length === 3) return generated({ cards: [card] });
        return generated({ reviews: [{ index: 0, verdict: 'certo', explanationSupported: true, evidence: 'busca binária exige elementos ordenados.' }] });
      }
      externalUrls.push(target);
      if (target.includes('blog.grancursosonline.com.br')) {
        return Response.json([{
          link: fetchedUrl,
          title: { rendered: 'Perfil da banca FGV: estilo de questões e pegadinhas' },
          content: { rendered: '<p>A banca FGV costuma elaborar enunciados contextualizados e explorar pegadinhas sutis nos requisitos de algoritmos e interpretação técnica.</p>' },
        }]);
      }
      return Response.json([]);
    });
    vi.stubGlobal('fetch', mock);

    expect(await generateErrorNoteFlashcards(privateInput, 'key', undefined, undefined, context)).toEqual([card]);
    expect(geminiCalls).toHaveLength(4);
    expect(geminiCalls[0].body.tools).toEqual([{ google_search: {} }]);
    expect(geminiCalls[1].body.tools).toBeUndefined();
    expect(externalUrls.length).toBeGreaterThan(0);
    expect(externalUrls.every(url => !url.includes('privada') && !url.includes('secreta'))).toBe(true);
    const generationInput = JSON.parse((geminiCalls[2].body.contents as { parts: { text: string }[] }[])[0].parts[0].text);
    expect(generationInput.boardResearch).toEqual([{ observation, sources: [fetchedUrl] }]);
  });

  it('gera cartões em estilo neutro quando a pesquisa não tem evidências verificáveis', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    let geminiStageCalls = 0;
    const mock = vi.fn<typeof fetch>().mockImplementation(async (url, request) => {
      const target = String(url);
      if (!target.startsWith('https://generativelanguage.googleapis.com/')) {
        return new Response('', { status: 404 });
      }
      const body = JSON.parse(String(request?.body));
      if (body.tools) {
        geminiStageCalls++;
        return generated({ fake: 'sem metadados da busca' });
      }
      if (body.systemInstruction?.parts?.[0]?.text?.includes('revisor técnico')) return reviewed();
      return generated({ cards: [card] });
    });
    vi.stubGlobal('fetch', mock);
    await expect(generateErrorNoteFlashcards(input, 'key', undefined, undefined, context)).resolves.toEqual([card]);
    expect(geminiStageCalls).toBe(4);
    const generationCall = mock.mock.calls.find(([url, request]) => {
      if (!String(url).startsWith('https://generativelanguage.googleapis.com/')) return false;
      const body = JSON.parse(String(request?.body));
      return !body.tools && body.generationConfig?.temperature === 0.75;
    });
    const generationPayload = JSON.parse(String(generationCall?.[1]?.body));
    expect(generationPayload.tools).toBeUndefined();
    expect(generationPayload.systemInstruction.parts[0].text).toContain('formulação neutra');
    expect(generationPayload.systemInstruction.parts[0].text).not.toContain('estilo Cebraspe');
    expect(JSON.parse(generationPayload.contents[0].parts[0].text)).toEqual(input);
    expect(log).toHaveBeenCalledWith('[Flashcard AI]', JSON.stringify({ code: 'exam_board_research_unavailable', fallback: 'neutral_style' }));
  });

  it('descarta cartão cujo gabarito não é confirmado na revisão, mesmo com pesquisa', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValueOnce(researched()).mockResolvedValueOnce(generated({ cards: [card] })).mockResolvedValueOnce(reviewed('indeterminado')));
    expect(await generateErrorNoteFlashcards(input, 'key', undefined, undefined, context)).toEqual([]);
  });

  it('usa responseSchema no revisor, faz fallback simplificado em HTTP 400 e não repete 429 em modelos secundários', async () => {
    const mock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ error: { status: 'INVALID_ARGUMENT' } }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ error: { status: 'UNAVAILABLE' } }, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ error: { status: 'RESOURCE_EXHAUSTED' } }, { status: 429 }))
      .mockResolvedValueOnce(reviewed());
    vi.stubGlobal('fetch', mock);

    const verified = await verifyFlashcards(
      explanation,
      [card],
      'key',
      ['gemini-helium', 'gemini-4-neon', 'gemini-4-hydrogen'],
      Date.now() + 60_000,
    );

    expect(verified).toEqual([card]);
    expect(mock).toHaveBeenCalledTimes(4);
    const firstBody = JSON.parse(String(mock.mock.calls[0][1]?.body));
    const secondBody = JSON.parse(String(mock.mock.calls[1][1]?.body));
    expect(firstBody.generationConfig.temperature).toBe(0.2);
    expect(firstBody.generationConfig.maxOutputTokens).toBe(8192);
    expect(firstBody.generationConfig.responseSchema?.required).toEqual(['reviews']);
    expect(secondBody.generationConfig.responseSchema).toBeUndefined();
    expect(String(mock.mock.calls[2][0])).toContain('/gemini-4-neon:');
    expect(String(mock.mock.calls[3][0])).toContain('/gemini-4-hydrogen:');
  });

  it('tenta nova rodada de revisão após HTTP 429 quando há orçamento disponível', async () => {
    vi.useFakeTimers();
    const mock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ error: { status: 'RESOURCE_EXHAUSTED' } }, { status: 429, headers: { 'Retry-After': '3' } }))
      .mockResolvedValueOnce(Response.json({ error: { status: 'RESOURCE_EXHAUSTED' } }, { status: 429 }))
      .mockResolvedValueOnce(reviewed());
    vi.stubGlobal('fetch', mock);

    try {
      const pending = verifyFlashcards(explanation, [card], 'key', ['gemini-helium', 'gemini-4-hydrogen'], Date.now() + 60_000);
      await vi.advanceTimersByTimeAsync(3_000);
      await expect(pending).resolves.toEqual([card]);
      expect(mock).toHaveBeenCalledTimes(3);
    } finally {
      vi.useRealTimers();
    }
  });

  it('integra a banca persistida do concurso ativo e respeita sua remoção na API autenticada', async () => {
    const container = createAppContainer({
      dbPath: ':memory:', mongoUri: '', isVercel: false,
      jwtSecret: 'test-secret-key-for-jwt-signing-only-2026',
      dataEncryptionKey: 'test-secret-key-for-data-encryption-only-2026',
      seedFilePath: '__none__', geminiApiKey: 'test-key',
    });
    try {
      await container.seedReady;
      const client = createHttpTestClient((req, res) => handleApiRequest(container, req, res));
      const { data: { token } } = await container.authController.register({ name: 'Teste de banca', email: 'banca@example.test', password: 'TestPassword123!' });
      const api = '/api/study-data';
      const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
      const { data } = await (await client(api, { headers })).json();
      const scoped = { ...headers, 'X-Contest-Id': 'another' };
      const save = (board: string, targetHeaders = scoped) => client(`${api}/batch`, {
        method: 'POST', headers: targetHeaders,
        body: JSON.stringify({ operations: [{ table: 'settings', action: 'patch', changes: { contestExamBoard: board } }] }),
      });
      expect((await save('Cesgranrio', { ...headers, 'X-Contest-Id': 'default' })).status).toBe(200);
      expect((await client(`${api}/workspace`, { method: 'PUT', headers: scoped, body: JSON.stringify(data) })).status).toBe(200);
      expect((await save('FGV')).status).toBe(200);
      const provider = vi.fn<typeof fetch>()
        .mockResolvedValueOnce(researched()).mockResolvedValueOnce(generated({ cards: [card] })).mockResolvedValueOnce(reviewed())
        .mockResolvedValueOnce(generated({ cards: [card] })).mockResolvedValueOnce(reviewed());
      vi.stubGlobal('fetch', provider);
      const generate = () => client(`${api}/error-notes/flashcards/generate`, {
        method: 'POST', headers: scoped, body: JSON.stringify({ ...input, examBoard: 'Cesgranrio' }),
      });
      const personalized = await generate();
      expect(personalized.status).toBe(200);
      expect(await personalized.json()).toEqual({ cards: [card] });
      expect(JSON.parse(JSON.parse(String(provider.mock.calls[0][1]?.body)).contents[0].parts[0].text).board).toBe('FGV');
      expect((await save('')).status).toBe(200);
      const generic = await generate();
      expect(generic.status).toBe(200);
      expect(await generic.json()).toEqual({ cards: [card] });
      expect(JSON.parse(String(provider.mock.calls[3][1]?.body)).tools).toBeUndefined();
      expect(provider).toHaveBeenCalledTimes(5);
    } finally { container.dbClient?.close(); }
  });
});
