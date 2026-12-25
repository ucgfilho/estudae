import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateErrorNoteFlashcards } from '../../../server/services/ErrorNoteFlashcardGenerator';
import { getExamBoardContext } from '../../../server/services/ExamBoardResearch';
import type { StudyWorkspaceDto } from '../../../server/dtos/study-data.dto';
import { EXAM_BOARDS, selectedExamBoard } from '../../domain/examBoards';
import { DEFAULT_SETTINGS } from '../../db/seed';
import { createAppContainer } from '../../../server/container';
import { handleApiRequest } from '../../../server/app';
import { createHttpTestClient } from './httpTestClient';

const explanation = 'Busca binária exige elementos ordenados.';
const input = { explanation, existingStatements: [] };
const context = { board: 'FGV', discipline: 'Algoritmos', topic: 'Busca binária' };
const card = { statement: 'A busca binária exige elementos ordenados.', answer: 'certo', explanation: 'O algoritmo exige ordenação.' };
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
    const payloads = mock.mock.calls.map(([, request]) => JSON.parse(String(request?.body)));
    expect(payloads.every(payload => payload.generationConfig.thinkingConfig.thinkingLevel === 'MEDIUM')).toBe(true);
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

  it('gera cartões em estilo neutro quando a pesquisa não tem evidências verificáveis', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(generated({ fake: 'sem metadados da busca' }))
      .mockResolvedValueOnce(generated({ fake: 'sem metadados da busca' }))
      .mockResolvedValueOnce(generated({ fake: 'sem metadados da busca' }))
      .mockResolvedValueOnce(generated({ fake: 'sem metadados da busca' }))
      .mockResolvedValueOnce(generated({ cards: [card] }))
      .mockResolvedValueOnce(reviewed());
    vi.stubGlobal('fetch', mock);
    await expect(generateErrorNoteFlashcards(input, 'key', undefined, undefined, context)).resolves.toEqual([card]);
    expect(mock).toHaveBeenCalledTimes(6);
    expect(mock.mock.calls.slice(0, 4).every(([, request]) => JSON.parse(String(request?.body)).tools?.[0]?.google_search)).toBe(true);
    const generationPayload = JSON.parse(String(mock.mock.calls[4][1]?.body));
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
