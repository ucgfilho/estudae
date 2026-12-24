import { readLines } from '../../src/lib/lines';
import { AppError } from '../errors/AppError';

type Candidate = { finishReason?: string; content?: { parts?: { thought?: boolean; text?: string }[] } };
type Envelope = { candidates?: Candidate[] };

function content(candidate?: Candidate) {
  return candidate?.content?.parts?.filter(part => !part.thought).map(part => part.text ?? '').join('') ?? '';
}

export async function readGeneration(response: Response, preview?: (text: string) => void) {
  if (!response.headers.get('content-type')?.includes('text/event-stream')) {
    const candidate = (await response.json() as Envelope).candidates?.[0];
    return { raw: content(candidate), finishReason: candidate?.finishReason };
  }
  let raw = '';
  let finishReason: string | undefined;
  let displayed = '';
  for await (const line of readLines(response)) {
    if (!line.startsWith('data:') || line.slice(5).trim() === '[DONE]') continue;
    const candidate = (JSON.parse(line.slice(5)) as Envelope).candidates?.[0];
    raw += content(candidate);
    finishReason = candidate?.finishReason ?? finishReason;
    // Preview only complete string fields. The full batch is validated separately.
    const fields = raw.matchAll(/"(?:statement|explanation)"\s*:\s*("(?:[^"\\]|\\.)*")/g);
    const text = Array.from(fields, match => JSON.parse(match[1]) as string).join('\n');
    if (text !== displayed) {
      preview?.(text.slice(displayed.length));
      displayed = text;
    }
  }
  return { raw, finishReason };
}

let running = 0;
const waiting: (() => void)[] = [];

// Keep a slot reserved when handing it to the next request.
export async function queueGeneration<T>(task: () => Promise<T>): Promise<T> {
  if (running < 4) running++;
  else {
    if (waiting.length >= 12) throw new AppError('Fila de geração cheia. Tente novamente.', 429);
    await new Promise<void>((resolve, reject) => {
      const resume = () => { clearTimeout(timer); resolve(); };
      const timer = setTimeout(() => {
        waiting.splice(waiting.indexOf(resume), 1);
        reject(new AppError('Fila ocupada. Tente novamente.', 503));
      }, 8000);
      waiting.push(resume);
    });
  }
  try {
    return await task();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running--;
  }
}
