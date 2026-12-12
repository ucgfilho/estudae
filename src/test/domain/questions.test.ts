import { describe, it, expect } from 'vitest';
import {
  validateQuestionForm,
  findDuplicateLog,
  buildDisciplineTopicOptions,
  type QuestionFormValues,
} from '../../domain/questions';
import type { QuestionLog, Topic } from '../../db/types';

describe('domain/questions - validation rules', () => {
  it('validates non-negative integer values', () => {
    const invalidForm: QuestionFormValues = {
      date: '2026-10-14',
      disciplineId: 'portugues',
      topicId: '',
      source: '',
      total: '10',
      correct: '-2', // negative!
      incorrect: '8',
      blank: '',
      durationMinutes: '',
      notes: '',
    };
    const result = validateQuestionForm(invalidForm);
    expect(result.value).toBeNull();
    expect(result.errors.correct).toBeDefined();
  });

  it('rejects decimal numbers for questions', () => {
    const decimalForm: QuestionFormValues = {
      date: '2026-10-14',
      disciplineId: 'portugues',
      topicId: '',
      source: '',
      total: '10.5',
      correct: '5.2',
      incorrect: '5.3',
      blank: '',
      durationMinutes: '',
      notes: '',
    };
    const result = validateQuestionForm(decimalForm);
    expect(result.value).toBeNull();
    expect(result.errors.total).toBeDefined();
  });

  it('calculates total automatically when total is left empty', () => {
    const form: QuestionFormValues = {
      date: '2026-10-14',
      disciplineId: 'engenharia',
      topicId: '',
      source: 'FCC',
      total: '', // left empty
      correct: '12',
      incorrect: '3',
      blank: '2',
      durationMinutes: '45',
      notes: '',
    };
    const result = validateQuestionForm(form);
    expect(result.errors).toEqual({});
    expect(result.totalWasComputed).toBe(true);
    expect(result.value?.total).toBe(17);
    expect(result.value?.correct).toBe(12);
    expect(result.value?.incorrect).toBe(3);
    expect(result.value?.blank).toBe(2);
  });

  it('warns when total is greater than classified questions', () => {
    const form: QuestionFormValues = {
      date: '2026-10-14',
      disciplineId: 'logica-programacao',
      topicId: '',
      source: '',
      total: '20',
      correct: '10',
      incorrect: '5',
      blank: '0',
      durationMinutes: '',
      notes: '',
    };
    const result = validateQuestionForm(form);
    expect(result.errors).toEqual({});
    expect(result.unclassified).toBe(5); // 20 - (10 + 5) = 5
  });

  it('rejects when classified exceeds total', () => {
    const form: QuestionFormValues = {
      date: '2026-10-14',
      disciplineId: 'nuvem',
      topicId: '',
      source: '',
      total: '10',
      correct: '8',
      incorrect: '5', // 8 + 5 = 13 > 10
      blank: '0',
      durationMinutes: '',
      notes: '',
    };
    const result = validateQuestionForm(form);
    expect(result.value).toBeNull();
    expect(result.errors.total).toContain('mais que o total informado');
  });

  it('detects duplicate logs to prevent silent duplicates', () => {
    const existing: QuestionLog[] = [
      {
        id: 'log-1',
        date: '2026-10-14',
        disciplineId: 'portugues',
        topicId: null,
        source: 'Cespe 2024',
        total: 20,
        correct: 16,
        incorrect: 4,
        blank: 0,
        durationMinutes: 30,
        notes: '',
        sessionId: null,
        createdAt: '',
        updatedAt: '',
      },
    ];

    const duplicateCandidate = {
      date: '2026-10-14',
      disciplineId: 'portugues',
      topicId: null,
      source: 'Cespe 2024',
      total: 20,
      correct: 16,
      incorrect: 4,
      blank: 0,
      durationMinutes: 30,
      notes: '',
    };

    const duplicate = findDuplicateLog(duplicateCandidate, existing);
    expect(duplicate).not.toBeNull();
    expect(duplicate?.id).toBe('log-1');

    // Different source should not be treated as duplicate
    const differentCandidate = {
      ...duplicateCandidate,
      source: 'FCC 2024',
    };
    expect(findDuplicateLog(differentCandidate, existing)).toBeNull();
  });

  it('builds ordered discipline options including topics and subtopics', () => {
    const makeTopic = (overrides: Partial<Topic> & { id: string; title: string }): Topic => ({
      disciplineId: 'portugues',
      parentTopicId: null,
      status: 'nao-iniciado',
      notes: '',
      order: 0,
      active: true,
      createdAt: '',
      updatedAt: '',
      ...overrides,
    });

    const topics: Topic[] = [
      makeTopic({ id: 't2', title: 'Sintaxe', order: 2 }),
      makeTopic({ id: 't1-sub2', title: 'Crase', parentTopicId: 't1', order: 2 }),
      makeTopic({ id: 't1', title: 'Morfologia', order: 1 }),
      makeTopic({ id: 't1-sub1', title: 'Classes de palavras', parentTopicId: 't1', order: 1 }),
      makeTopic({ id: 't1-sub-inactive', title: 'Inativo', parentTopicId: 't1', order: 3, active: false }),
      makeTopic({ id: 'other-disc', disciplineId: 'direito', title: 'Direito Administrativo', order: 1 }),
    ];

    expect(buildDisciplineTopicOptions(topics, 'portugues')).toEqual([
      { id: 't1', label: 'Morfologia', isSubtopic: false },
      { id: 't1-sub1', label: '↳ Classes de palavras', isSubtopic: true },
      { id: 't1-sub2', label: '↳ Crase', isSubtopic: true },
      { id: 't2', label: 'Sintaxe', isSubtopic: false },
    ]);

    expect(buildDisciplineTopicOptions(topics, 'portugues', { activeOnly: false })).toEqual([
      { id: 't1', label: 'Morfologia', isSubtopic: false },
      { id: 't1-sub1', label: '↳ Classes de palavras', isSubtopic: true },
      { id: 't1-sub2', label: '↳ Crase', isSubtopic: true },
      { id: 't1-sub-inactive', label: '↳ Inativo', isSubtopic: true },
      { id: 't2', label: 'Sintaxe', isSubtopic: false },
    ]);

    expect(buildDisciplineTopicOptions(topics, '')).toEqual([]);
  });
});
