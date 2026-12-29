import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_FLASHCARDS_PER_ERROR_NOTE } from '../../../src/db/types';
import { generateErrorNoteFlashcards } from '../../../server/services/ErrorNoteFlashcardGenerator';
import { geminiThinkingConfig } from '../../../server/services/geminiThinking';
import { verifyFlashcards } from '../../../server/services/FlashcardVerifier';

// Estes testes isolam a geração; a revisão real é exercitada no teste do fluxo completo.
vi.mock('../../../server/services/FlashcardVerifier', () => ({
  verifyFlashcards: vi.fn(async (_source: string, cards: unknown[]) => cards),
}));

const input = { explanation: 'Busca binária exige elementos ordenados.', existingStatements: [] };
const card = { statement: 'A busca binária exige elementos ordenados.', answer: 'certo', explanation: 'Exige ordenação.' };
function response(text: string, finishReason = 'STOP') {
  return Response.json({ candidates: [{ finishReason, content: { parts: [{ thought: true, text: 'segredo' }, { text }] } }] });
}

describe('generateErrorNoteFlashcards', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); vi.mocked(verifyFlashcards).mockClear(); });
  it('usa modelo rápido, JSON estruturado e pensamento médio', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response(JSON.stringify({ cards: [card] })));
    vi.stubGlobal('fetch', fetchMock);
    expect(await generateErrorNoteFlashcards({ ...input, other: 'privado' }, 'test-key')).toEqual([card]);
    const [url, request] = fetchMock.mock.calls[0];
    expect(url).toContain('/gemini-3.5-flash-lite:');
    const payload = JSON.parse(String(request?.body));
    expect(JSON.parse(payload.contents[0].parts[0].text)).toEqual(input);
    expect(payload.generationConfig).toMatchObject({ thinkingConfig: { thinkingLevel: 'MEDIUM' }, responseMimeType: 'application/json', responseSchema: { properties: { cards: { type: 'ARRAY' } } }, maxOutputTokens: 16384 });
    expect(payload.systemInstruction.parts[0].text).toContain('exclusivamente');
    expect(payload.systemInstruction.parts[0].text).toContain('aborde cada um individualmente, um por um, sem omitir nenhum');
    expect(payload.systemInstruction.parts[0].text).toContain('confira se cada erro está contemplado nos cartões novos ou nos existentes');
    expect(payload.systemInstruction.parts[0].text).not.toContain('com o mínimo de cartões');
  });
  it.each([JSON.stringify([card]), JSON.stringify({ flashcards: [card] }), '```json\n' + JSON.stringify({ cards: [card] }) + '\n```', '{"cards":[]}'])('normaliza JSON válido e ignora pensamentos', async (raw) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(raw)));
    expect(await generateErrorNoteFlashcards(input, 'key')).toEqual(raw === '{"cards":[]}' ? [] : [card]);
  });
  it('sorteia planos mistos e variados e exige os gabaritos por posição', async () => {
    const orders = new Set<string>();
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, request) => {
      const prompt = JSON.parse(String(request?.body)).systemInstruction.parts[0].text as string;
      const line = prompt.split('\n').find((item) => item.startsWith('Card 1:'))!;
      const answers = [...line.matchAll(/Card (\d+): answer="(certo|errado)"/g)].map((match) => match[2]).slice(0, 5);
      expect(answers).toHaveLength(5);
      expect(answers).toContain('certo');
      expect(answers).toContain('errado');
      expect(prompt).toContain('erro técnico sutil e objetivo');
      expect(prompt).toContain('assertiva 100% verdadeira');
      orders.add(answers.join(','));
      return response(JSON.stringify({ cards: answers.map((answer) => ({ ...card, answer })) }));
    });
    vi.stubGlobal('fetch', fetchMock);
    for (let index = 0; index < 30; index++) await generateErrorNoteFlashcards(input, 'key');
    expect(orders.size).toBeGreaterThan(1);
  });
  it.each(['certo', 'errado'])('rejeita lote uniforme %s e usa fallback', async (answer) => {
    const limitedInput = { ...input, existingStatements: Array(MAX_FLASHCARDS_PER_ERROR_NOTE - 2).fill('existente') };
    const fetchMock = vi.fn<typeof fetch>().mockImplementation(async (_url, request) => {
      if (fetchMock.mock.calls.length === 1) return response(JSON.stringify({ cards: [{ ...card, answer }, { ...card, answer }] }));
      const prompt = JSON.parse(String(request?.body)).systemInstruction.parts[0].text as string;
      const line = prompt.split('\n').find((item) => item.startsWith('Card 1:'))!;
      const answers = [...line.matchAll(/answer="(certo|errado)"/g)].map((match) => match[1]);
      return response(JSON.stringify({ cards: answers.map((value) => ({ ...card, answer: value })) }));
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await generateErrorNoteFlashcards(limitedInput, 'key');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(new Set(result.map((item) => item.answer))).toEqual(new Set(['certo', 'errado']));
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
    expect(fetchMock.mock.calls[0][0]).toContain('/gemini-3.5-flash-lite:');
    expect(fetchMock.mock.calls[1][0]).toContain('/gemini-3.8-flash:');
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body)).generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MEDIUM' });
  });
  it('prioriza revisores saudáveis na verificação e rebaixa modelos que falharam na geração', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(response(JSON.stringify({ cards: [card] })));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateErrorNoteFlashcards(input, 'key')).resolves.toEqual([card]);
    const reviewerModels = vi.mocked(verifyFlashcards).mock.calls[0][3];
    expect(reviewerModels).toEqual(['gemini-3.1-flash-lite', 'gemini-3.5-flash', 'gemini-3.8-flash', 'gemini-3.5-flash-lite']);
  });
  it('retenta HTTP 400 no mesmo modelo sem responseSchema, mas preserva pensamento médio', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 400 })).mockResolvedValueOnce(response('{"cards":[]}'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateErrorNoteFlashcards(input, 'key')).resolves.toEqual([]);
    expect(fetchMock.mock.calls[1][0]).toContain('/gemini-3.5-flash-lite:');
    const config = JSON.parse(String(fetchMock.mock.calls[1][1].body)).generationConfig;
    expect(config.thinkingConfig).toEqual({ thinkingLevel: 'MEDIUM' });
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
    expect(fetchMock.mock.calls.map(([url]) => String(url).match(/models\/(.*?):/ )?.[1])).toEqual(['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.1-flash-lite']);
    expect(JSON.parse(String(fetchMock.mock.calls[2][1].body)).generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MEDIUM' });
  });
  it('usa o último fallback quando os demais modelos não estão disponíveis', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(new Response('', { status: 503 })).mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValueOnce(new Response('', { status: 404 })).mockResolvedValueOnce(response('{"cards":[]}'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateErrorNoteFlashcards(input, 'key')).resolves.toEqual([]);
    expect(fetchMock.mock.calls[3][0]).toContain('/gemini-3.5-flash:');
    expect(JSON.parse(String(fetchMock.mock.calls[3][1].body)).generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MEDIUM' });
    expect(geminiThinkingConfig('gemini-2.5-flash')).toEqual({ thinkingBudget: 4096 });
  });
  it('faz fallback após timeout e limita o orçamento compartilhado', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockImplementationOnce(() => { vi.setSystemTime(Date.now() + 70_000); throw new DOMException('private', 'TimeoutError'); }).mockResolvedValueOnce(response('{"cards":[]}'));
    const timeout = vi.spyOn(AbortSignal, 'timeout'); vi.stubGlobal('fetch', fetchMock);
    await generateErrorNoteFlashcards(input, 'key');
    expect(timeout.mock.calls.map(([ms]) => ms)).toEqual([25_000, 10_000]);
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
    const fetchMock = vi.fn().mockRejectedValueOnce({ name: 'TimeoutError', message: 'private-secret' }).mockRejectedValueOnce(new Error('private-secret')).mockRejectedValueOnce(new Error('private-secret')).mockRejectedValueOnce(new Error('private-secret'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(generateErrorNoteFlashcards(input, 'private-key')).rejects.toMatchObject({ statusCode: 503 });
    const logs = log.mock.calls.map((call) => JSON.parse(String(call[1])));
    expect(logs.map((item) => item.code)).toEqual(['timeout', 'network_error', 'network_error', 'network_error']);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/private-secret|private-key/);
  });
  it('never logs provider response bodies', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response('sensitive-provider-response', { status: 503 })).mockResolvedValueOnce(new Response('sensitive-provider-response', { status: 404 })).mockResolvedValueOnce(new Response('sensitive-provider-response', { status: 500 })).mockResolvedValueOnce(new Response('sensitive-provider-response', { status: 500 })));
    await expect(generateErrorNoteFlashcards(input, 'private-key')).rejects.toMatchObject({ statusCode: 503 });
    expect(log).toHaveBeenCalledTimes(4);
    expect(JSON.stringify(log.mock.calls)).not.toMatch(/sensitive-provider-response|private-key/);
  });

});

it('transmite enunciado e explicação sem pensamentos e valida o lote ao final', async () => {
  const event = (text: string, finishReason?: string) => 'data: ' + JSON.stringify({
    candidates: [{ finishReason, content: { parts: [{ thought: true, text: 'privado' }, { text }] } }],
  }) + '\n\n';
  const raw = JSON.stringify({ cards: [card] });
  const boundary = raw.indexOf('"answer"');
  const stream = event(raw.slice(0, boundary)) + event(raw.slice(boundary), 'STOP');
  const fetchMock = vi.fn().mockResolvedValue(new Response(stream, { headers: { 'Content-Type': 'text/event-stream' } }));
  vi.stubGlobal('fetch', fetchMock);
  try {
    const preview = vi.fn();
    expect(await generateErrorNoteFlashcards(input, 'test', preview)).toEqual([card]);
    expect(fetchMock.mock.calls[0][0]).toContain('streamGenerateContent?alt=sse');
    expect(preview.mock.calls.flat().join('')).toBe(card.statement + '\n' + card.explanation);
  } finally {
    vi.unstubAllGlobals();
  }
});
