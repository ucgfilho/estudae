import { useEffect, useRef, useState } from 'react';
import type { ErrorFlashcard } from '../db/types';
import { generateFlashcardsForErrorNote, requestErrorNoteFlashcards } from '../services/performance';
import { errorMessage } from '../lib/utils';

interface DraftAiOptions {
  existingCards: ErrorFlashcard[];
  onCardsGenerated: (cards: ErrorFlashcard[]) => void;
}

/** Gerencia a chamada abortável de geração de flashcards com IA para uma anotação de erro. */
export function useFlashcardAiGeneration(
  open: boolean,
  noteId: string | undefined,
  draftOptions?: DraftAiOptions,
) {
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
    if ((!noteId && !draftOptions) || !trimmed || requestRef.current) return null;

    const request = new AbortController();
    requestRef.current = request;
    setGenerating(true);
    setError(null);
    setGeneratedCount(null);

    try {
      let count: number;
      if (noteId) {
        count = await generateFlashcardsForErrorNote(noteId, trimmed, request.signal);
      } else {
        const cards = await requestErrorNoteFlashcards(trimmed, draftOptions!.existingCards, request.signal);
        if (request.signal.aborted) return null;
        if (cards.length > 0) draftOptions!.onCardsGenerated(cards);
        count = cards.length;
      }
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
