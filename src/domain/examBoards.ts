// Seleção das bancas de maior presença em concursos públicos brasileiros.
// Referências: Folha Dirigida/Qconcursos e JC Concursos (por organizadora).
export const EXAM_BOARDS: readonly string[] = [
  "Cebraspe",
  "Cesgranrio",
  "FGV",
  "FCC",
  "Vunesp",
  "Instituto AOCP",
  "IBFC",
  "Instituto Quadrix",
  "Idecan",
  "Fundatec",
  "Instituto Consulplan",
  "Consulpam",
  "Iades",
  "IBGP",
  "Fundep",
  "Avança SP",
  "Instituto Access",
  "Nosso Rumo",
  "Selecon",
  "IBADE",
];

export function normalizeExamBoard(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]/g, '');
}

export function selectedExamBoard(value?: string): string {
  const board = value?.trim() ?? '';
  return ['qualquerbanca', 'bancaexaminadora', 'adefinir', 'sembanca'].includes(normalizeExamBoard(board)) ? '' : board;
}
