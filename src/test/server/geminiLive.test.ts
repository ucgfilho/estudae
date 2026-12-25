import { expect, it } from 'vitest';
import { getServerEnv } from '../../../server/config/env';
import { createAppContainer } from '../../../server/container';
import { handleApiRequest } from '../../../server/app';
import { createHttpTestClient } from './httpTestClient';

const liveTest = process.env.RUN_LIVE_GEMINI === '1' ? it : it.skip;

// Deliberately uses the real provider, synthetic study data and an isolated SQLite database.
liveTest('gera e revisa cartões reais com e sem pesquisa da banca', async () => {
  const geminiApiKey = getServerEnv().geminiApiKey;
  if (!geminiApiKey) throw new Error('Configure GEMINI_API_KEY no ambiente ou em .env para executar o teste real.');
  const container = createAppContainer({
    dbPath: ':memory:', mongoUri: '', isVercel: false,
    jwtSecret: 'smoke-test-key-for-jwt-signing-only-2026',
    dataEncryptionKey: 'smoke-test-key-for-data-encryption-only-2026',
    seedFilePath: '__none__', geminiApiKey,
  });
  try {
    await container.seedReady;
    const client = createHttpTestClient((req, res) => handleApiRequest(container, req, res));
    const { data: { token } } = await container.authController.register({
      name: 'Teste Gemini', email: 'gemini-smoke@example.test', password: 'SyntheticTest123!',
    });
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
    const explanation = 'A busca binária exige uma sequência ordenada. A cada comparação, ela descarta uma metade do intervalo. A busca linear percorre os elementos sequencialmente e não exige ordenação. A complexidade temporal de pior caso da busca binária em um vetor ordenado é O(log n).';
    for (const contestExamBoard of ['FGV', '']) {
      const save = await client('/api/study-data/batch', {
        method: 'POST', headers,
        body: JSON.stringify({ operations: [{ table: 'settings', action: 'patch', changes: { contestExamBoard } }] }),
      });
      expect(save.status).toBe(200);
      const response = await client('/api/study-data/error-notes/flashcards/generate', {
        method: 'POST', headers, body: JSON.stringify({ explanation, existingStatements: [] }),
      });
      const result = await response.json();
      expect(response.status, result.error ?? `Fluxo ${contestExamBoard || 'sem banca'}`).toBe(200);
      expect(result.cards.length).toBeGreaterThan(0);
      for (const card of result.cards) {
        expect(card.statement.trim()).not.toBe('');
        expect(['certo', 'errado']).toContain(card.answer);
        expect(card.explanation.trim()).not.toBe('');
      }
    }
  } finally { container.dbClient?.close(); }
}, 240_000);
