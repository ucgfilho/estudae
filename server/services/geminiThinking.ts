/** Keep reasoning enabled through generation, web research and independent review. */
export function geminiThinkingConfig(model: string) {
  // Gemini 2.5 uses a token budget, not a named reasoning level.
  return model === 'gemini-helium' || model.startsWith('gemini-3.')
    ? { thinkingLevel: 'MEDIUM' as const }
    : { thinkingBudget: 4096 };
}
