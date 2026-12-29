/** Keep reasoning enabled through generation, web research and independent review. */
export function geminiThinkingConfig(model: string, level: 'LOW' | 'MEDIUM' = 'MEDIUM') {
  // Gemini 2.5 uses a token budget, not a named reasoning level.
  return model.startsWith('gemini-2.5')
    ? { thinkingBudget: level === 'LOW' ? 1024 : 4096 }
    : { thinkingLevel: level };
}

const ALLOWED_PROVIDER_CODES = [
  'API_KEY_INVALID',
  'API_KEY_EXPIRED',
  'PERMISSION_DENIED',
  'UNAUTHENTICATED',
  'NOT_FOUND',
  'INVALID_ARGUMENT',
  'FAILED_PRECONDITION',
  'RESOURCE_EXHAUSTED',
  'RATE_LIMIT_EXCEEDED',
  'SERVICE_DISABLED',
  'API_KEY_SERVICE_BLOCKED',
  'UNAVAILABLE',
  'DEADLINE_EXCEEDED',
  'INTERNAL',
] as const;

const ALLOWED_FINISH_REASONS = ['STOP', 'MAX_TOKENS', 'SAFETY', 'RECITATION', 'OTHER'] as const;

export function safeFinishReason(value: unknown): string | undefined {
  return typeof value === 'string' && (ALLOWED_FINISH_REASONS as readonly string[]).includes(value) ? value : undefined;
}

// Only extract recognized provider codes; free-form messages may contain secrets or user data.
export async function readSafeProviderError(response: Response): Promise<{ apiErrorStatus?: string; apiErrorReason?: string }> {
  const errorBody = await response.json().catch(() => null) as {
    error?: { status?: unknown; details?: { reason?: unknown }[] };
  } | null;
  const safeCode = (value: unknown) => typeof value === 'string' && (ALLOWED_PROVIDER_CODES as readonly string[]).includes(value) ? value : undefined;
  return {
    apiErrorStatus: safeCode(errorBody?.error?.status),
    apiErrorReason: Array.isArray(errorBody?.error?.details)
      ? errorBody.error.details.map((detail) => safeCode(detail?.reason)).find(Boolean)
      : undefined,
  };
}
