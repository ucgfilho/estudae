import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateErrorNoteFlashcards } from '../../../server/services/ErrorNoteFlashcardGenerator';

const input = { explanation: 'Busca binária exige elementos ordenados.', existingStatements: [] };
const card = { statement: 'A busca binária exige elementos ordenados.', answer: 'certo', explanation: 'Exige ordenação.' };
function response(text: string, finishReason = 'STOP') {
  return Response.json({ candidates: [{ finishReason, content: { parts: [{ thought: true, text: 'segredo' }, { text }] } }] });
}

describe('generateErrorNoteFlashcards', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });
  it('usa modelo rápido, JSON estruturado e pensamento baixo', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response(JSON.stringify({ cards: [card] })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await generateErrorNoteFlashcards({ ...input, other: 'privado' }, 'test-key')).toEqual([card]);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toContain('/gemini-3.8-flash:');
    const payload = JSON.parse(String(request?.body));
    expect(JSON.parse(payload.contents[0].parts[0].text)).toEqual(input);
    expect(payload.generationConfig).toMatchObject({ thinkingConfig: { thinkingLevel: 'LOW' }, responseMimeType: 'application/json', responseSchema: { properties: { cards: { type: 'ARRAY' } } }, maxOutputTokens: 8192 });
    expect(payload.systemInstruction.parts[0].text).toContain('exclusivamente');
  });
  it.each([JSON.stringify([card]), JSON.stringify({ flashcards: [card] }), '```json\n' + JSON.stringify({ cards: [card] }) + '\n```', '{"cards":[]}'])('normaliza JSON válido e ignora pensamentos', async (raw) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(raw)));
    expect(await generateErrorNoteFlashcards(input, 'key')).toEqual(raw === '{"cards":[]}' ? [] : [card]);
  });
  it('valida entrada e chave antes da chamada', async () => {
    const fetchMock = vi.fn(); vi.stubGlobal('fetch', fetchMock);
    await expect(generateErrorNoteFlashcards({ ...input, explanation: ' ' }, 'key')).rejects.toMatchObject({ statusCode: 422 });
    await expect(generateErrorNoteFlashcards(input, '')).rejects.toMatchObject({ statusCode: 503 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each([404, 429, 500, 501, 503, 599])('faz fallback após HTTP %i', async (status) => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('secret payload', { status })).mockResolvedValueOnce(response(JSON.stringify({ cards: [card] })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await generateErrorNoteFlashcards(input, 'key')).toEqual([card]);
    expect(fetchMock.mock.calls[0][0]).toContain('/gemini-3.8-flash:');
    expect(fetchMock.mock.calls[1][0]).toContain('/gemini-3.5-flash-lite:');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body)).generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MINIMAL' });
  });
  it('retenta HTTP 400 no mesmo modelo sem thinkingConfig e responseSchema', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 400 })).mockResolvedValueOnce(response('{"cards":[]}'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateErrorNoteFlashcards(input, 'key')).resolves.toEqual([]);
    expect(fetchMock.mock.calls[1][0]).toContain('/gemini-3.8-flash:');
    const config = JSON.parse(String(fetchMock.mock.calls[1][1].body)).generationConfig;
    expect(config).not.toHaveProperty('thinkingConfig');
    expect(config).not.toHaveProperty('responseSchema');
  });
  it.each([401, 403])('identifica configuração inválida para HTTP %i', async (status) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status })));
    await expect(generateErrorNoteFlashcards(input, 'key')).rejects.toMatchObject({ statusCode: 503, code: 'FLASHCARD_AI_NOT_CONFIGURED' });
  });
  it('registra códigos seguros do provedor sem mensagem ou segredo', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error: { status: 'INVALID_ARGUMENT', message: 'private-key', details: [{ reason: 'API_KEY_INVALID' }] } }, { status: 400 })));
    await expect(generateErrorNoteFlashcards(input, 'private-key')).rejects.toMatchObject({ code: 'FLASHCARD_AI_NOT_CONFIGURED' });
    expect(JSON.stringify(log.mock.calls)).toContain('API_KEY_INVALID');
    expect(JSON.stringify(log.mock.calls)).not.toContain('private-key');
  });
  it('usa o segundo fallback quando os dois primeiros modelos falham', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(response(JSON.stringify({ cards: [card] })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await generateErrorNoteFlashcards(input, 'key')).toEqual([card]);
    expect(fetchMock.mock.calls.map(([url]) => String(url).match(/models\/(.*?):/ )?.[1])).toEqual(['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite']);
  });
  it('usa último fallback legado quando os demais não estão disponíveis', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValueOnce(response('{"cards":[]}'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateErrorNoteFlashcards(input, 'key')).resolves.toEqual([]);
    expect(fetchMock.mock.calls[3][0]).toContain('/gemini-2.5-flash:');
    expect(JSON.parse(String(fetchMock.mock.calls[3][1].body)).generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 });
  });
  it('faz fallback após timeout e limita o orçamento compartilhado', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementationOnce(() => { vi.setSystemTime(Date.now() + 30_000); throw new DOMException('private', 'TimeoutError'); }).mockResolvedValueOnce(response('{"cards":[]}'));
    const timeout = vi.spyOn(AbortSignal, 'timeout'); vi.stubGlobal('fetch', fetchMock);
    await generateErrorNoteFlashcards(input, 'key');
    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([18_000, 8_000]);
  });
  it('rejeita resposta truncada ou inválida e nunca registra dados sensíveis', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(response('secret', 'MAX_TOKENS')).mockResolvedValueOnce(response('{"cards":')).mockResolvedValue(response('{"cards":')));
    await expect(generateErrorNoteFlashcards(input, 'private-key')).rejects.toMatchObject({ statusCode: 503 });
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/secret|private-key|Busca binária/);
  });
  it('sinaliza esgotamento de cota', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('secret', { status: 429 })));
    await expect(generateErrorNoteFlashcards(input, 'key')).rejects.toMatchObject({ statusCode: 429 });
  });
  it('classifies cross-realm timeouts and network failures without logging private details', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = vi.fn().mockRejectedValueOnce({ name: 'TimeoutError', message: 'private-secret' }).mockRejectedValueOnce(new Error('private-secret')).mockRejectedValueOnce(new Error('private-secret'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateErrorNoteFlashcards(input, 'private-key')).rejects.toMatchObject({ statusCode: 503 });
    const logs = log.mock.calls.map((call) => JSON.parse(String(call[1])));
    expect(logs.map((item) => item.code)).toEqual(['timeout', 'network_error', 'network_error', 'network_error']);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/private-secret|private-key/);
  });
  it('never logs provider response bodies', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('sensitive-provider-response', { status: 503 })).mockResolvedValueOnce(new Response('sensitive-provider-response', { status: 404 })).mockResolvedValueOnce(new Response('sensitive-provider-response', { status: 500 })));
    await expect(generateErrorNoteFlashcards(input, 'private-key')).rejects.toMatchObject({ statusCode: 503 });
    expect(log).toHaveBeenCalledTimes(4);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/sensitive-provider-response|private-key/);
  });

});
