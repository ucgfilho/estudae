export type ReportSort = 'default' | 'metric-desc' | 'metric-asc' | 'count-desc' | 'count-asc' | 'name-asc' | 'name-desc';

/** Ordena sem modificar os dados de origem; percentuais indisponíveis ficam por último. */
export function sortReportRows<T>(
  rows: readonly T[],
  sort: ReportSort,
  fields: { name: (row: T) => string; metric: (row: T) => number | null; count: (row: T) => number },
): T[] {
  const result = [...rows];
  if (sort === 'default') return result;
  return result.sort((a, b) => {
    if (sort === 'name-asc' || sort === 'name-desc') {
      return fields.name(a).localeCompare(fields.name(b), 'pt-BR') * (sort === 'name-asc' ? 1 : -1);
    }
    if (sort === 'count-asc' || sort === 'count-desc') {
      return (fields.count(a) - fields.count(b)) * (sort === 'count-asc' ? 1 : -1);
    }
    const valueA = fields.metric(a);
    const valueB = fields.metric(b);
    if (valueA === null) return valueB === null ? 0 : 1;
    if (valueB === null) return -1;
    return (valueA - valueB) * (sort === 'metric-asc' ? 1 : -1);
  });
}
