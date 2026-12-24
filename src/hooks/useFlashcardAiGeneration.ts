import { useEffect, useRef, useState } from 'react';
import { generateFlashcardsForErrorNote } from '../services/performance';
import { errorMessage } from '../lib/utils';

/** Gerencia a chamada abortável de geração de flashcards com IA para uma anotação de erro. */
export function useFlashcardAiGeneration(open: boolean, noteId: string | undefined) {
  const [preview, setPreview] = useState('');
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
    setPreview('');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const words: string[] = [];
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reveal = () => {
      if (request.signal.aborted || !words.length) {
        timer = undefined;
        return;
      }
      const word = words.shift()!;
      setPreview(previous => previous + word);
      timer = setTimeout(reveal, 35);
    };
    const append = (text: string) => {
      if (request.signal.aborted) return;
      if (!text) {
        words.length = 0;
        setPreview('');
      } else if (reducedMotion) {
        setPreview(previous => previous + text);
      } else {
        words.push(...(text.match(/\s*\S+/g) ?? []));
        if (!timer) reveal();
      }
    };
    setError(null);
    setGeneratedCount(null);

    try {
      const count = await generateFlashcardsForErrorNote(noteId, trimmed, request.signal, append);
      // Keep a buffered response visible briefly without delaying persistence.
      const until = Date.now() + 700;
      while (words.length && !request.signal.aborted && Date.now() < until) {
        await new Promise(resolve => setTimeout(resolve, 35));
      }
      if (!request.signal.aborted) setGeneratedCount(count);
      return request.signal.aborted ? null : count;
    } catch (err) {
      if (!request.signal.aborted) setError(errorMessage(err));
      return null;
    } finally {
      clearTimeout(timer);
      if (requestRef.current === request) {
        requestRef.current = null;
        setGenerating(false);
      }
    }
  };

  return { preview, generating, error, setError, generatedCount, generate };
}
