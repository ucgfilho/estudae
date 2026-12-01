import { useEffect, useRef, useState } from 'react';
import { generateFlashcardsForErrorNote } from '../services/performance';
import { errorMessage } from '../lib/utils';

/** Gerencia a chamada abortável de geração de flashcards com IA para uma anotação de erro. */
export function useFlashcardAiGeneration(open: boolean, noteId: string | undefined) {
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedCount, setGeneratedCount] = useState<number | null>(null);
  const requestRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setGenerating(false);
    setError(null);
    setGeneratedCount(null);
    return () => {
      requestRef.current?.abort();
      requestRef.current = null;
    };
  }, [open, noteId]);

  const generate = async (explanation: string): Promise<number | null> => {
    const trimmed = explanation.trim();
    if (!noteId || !trimmed || requestRef.current) return null;

    const request = new AbortController();
    requestRef.current = request;
    setGenerating(true);
    setError(null);
    setGeneratedCount(null);

    try {
      const count = await generateFlashcardsForErrorNote(noteId, trimmed, request.signal);
      if (!request.signal.aborted) setGeneratedCount(count);
      return request.signal.aborted ? null : count;
    } catch (err) {
      if (!request.signal.aborted) setError(errorMessage(err));
      return null;
    } finally {
      if (requestRef.current === request) {
        requestRef.current = null;
        setGenerating(false);
      }
    }
  };

  return { generating, error, setError, generatedCount, generate };
}
