// HTTP chunks can split both a UTF-8 character and a JSON record.
export async function* readLines(response: Response) {
  if (!response.body) throw new Error('Resposta sem conteúdo.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      pending += decoder.decode(value, { stream: !done });
      const lines = pending.split('\n');
      pending = lines.pop()!;
      for (const line of lines) if (line.trim()) yield line.trim();
      if (done) break;
    }
    if (pending.trim()) yield pending.trim();
  } finally {
    await reader.cancel().catch(() => {});
  }
}
