import { describe, expect, it } from 'vitest';
import { sortReportRows } from '../../domain/reportSorting';

const rows = [
  { name: 'Redes', metric: null, count: 0 },
  { name: 'Lógica', metric: 0, count: 8 },
  { name: 'Banco de Dados', metric: 80, count: 4 },
];
const fields = { name: (row: typeof rows[number]) => row.name, metric: (row: typeof rows[number]) => row.metric, count: (row: typeof rows[number]) => row.count };

describe('Ordenação de relatórios', () => {
  it('ordena percentuais nos dois sentidos sem confundir ausência de dados com 0%', () => {
    expect(sortReportRows(rows, 'metric-desc', fields).map(r => r.name)).toEqual(['Banco de Dados', 'Lógica', 'Redes']);
    expect(sortReportRows(rows, 'metric-asc', fields).map(r => r.name)).toEqual(['Lógica', 'Banco de Dados', 'Redes']);
  });

  it('ordena contagens e nomes sem alterar a ordem original', () => {
    expect(sortReportRows(rows, 'count-desc', fields).map(r => r.name)).toEqual(['Lógica', 'Banco de Dados', 'Redes']);
    expect(sortReportRows(rows, 'count-asc', fields).map(r => r.name)).toEqual(['Redes', 'Banco de Dados', 'Lógica']);
    expect(sortReportRows(rows, 'name-asc', fields).map(r => r.name)).toEqual(['Banco de Dados', 'Lógica', 'Redes']);
    expect(sortReportRows(rows, 'name-desc', fields).map(r => r.name)).toEqual(['Redes', 'Lógica', 'Banco de Dados']);
    expect(sortReportRows(rows, 'default', fields)).toEqual(rows);
    expect(rows[0].name).toBe('Redes');
  });
});
