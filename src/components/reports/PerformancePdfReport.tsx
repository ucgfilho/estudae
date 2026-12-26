import { PdfBar, PdfDocument, PdfEmpty, PdfMetric, PdfSection } from '../pdf/PdfDocument';
import { PdfSeriesChart } from '../pdf/PdfSeriesChart';
import type { AccuracyPoint, DisciplineAccuracy, DisciplineProgress, Granularity, QuestionTotals, ReviewBuckets, StudyTimePoint, TopicAccuracy, TopicProgress, topicProgressSeries } from '../../domain/metrics';
import { formatDate, type DateKey } from '../../lib/dates';
import { formatInteger, formatMinutes, formatPercent } from '../../lib/format';

interface PerformancePdfReportProps {
  contestName: string; contestRole?: string; today: DateKey; startDate: DateKey;
  granularity: Granularity; periodDays: string;
  studiedMinutes: number; completedSessions: number; questionTotals: QuestionTotals;
  progress: TopicProgress; reviews: ReviewBuckets;
  studyData: StudyTimePoint[]; accuracyData: AccuracyPoint[];
  topicData: ReturnType<typeof topicProgressSeries>;
  disciplineData: DisciplineAccuracy[]; disciplineProgress: DisciplineProgress[]; worstTopics: TopicAccuracy[];
}

const COLORS = { blue: '#1e40af', green: '#18774b', red: '#b33c3c', gray: '#aebaca', gold: '#a16b11' };
const integer = formatInteger;
const percent = formatPercent;
const num = 'pdf-number';

function Distribution({ title, items }: { title: string; items: { label: string; value: number; color: string }[] }) {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  return <div className="pdf-panel">
    <h3>{title}</h3>
    <div className="pdf-distribution" aria-hidden="true">
      {items.map(item => <span key={item.label} style={{ backgroundColor: item.color, width: `${total ? item.value / total * 100 : 0}%` }} />)}
    </div>
    <div className="pdf-legend">{items.map(item => <span className="pdf-legend-item" key={item.label}>
      <span className="pdf-swatch" style={{ backgroundColor: item.color }} />{item.label}: <strong>{integer(item.value)}</strong>
    </span>)}</div>
  </div>;
}

export function PerformancePdfReport({ contestName, contestRole, today, startDate, granularity, periodDays,
  studiedMinutes, completedSessions, questionTotals, progress, reviews, studyData, accuracyData, topicData,
  disciplineData, disciplineProgress, worstTopics }: PerformancePdfReportProps) {
  const granularityLabel = { day: 'Diário', week: 'Semanal', month: 'Mensal' }[granularity];
  const disciplines = new Map(disciplineData.map(discipline => [discipline.disciplineId, discipline.name]));
  const timeRows = studyData.filter(point => point.studiedMinutes > 0 || point.plannedMinutes > 0);
  const accuracyRows = accuracyData.filter(point => point.total > 0);
  const accuracyChart = accuracyData.filter(point => point.accuracy !== null);
  const progressRows = topicData.filter(point => point.coverage !== null || point.backupCoverage !== null || point.approached !== null || point.backupApproached !== null);
  const hasBackups = progressRows.some(point => point.backupDate);
  // Mantém o histórico legível sem repetir valores carregados de um mesmo registro em todos os agrupamentos.
  const progressChanges = progressRows.filter((point, index) => {
    const previous = progressRows[index - 1];
    return !previous || index === progressRows.length - 1 || point.coverage !== previous.coverage || point.approached !== previous.approached ||
      point.backupCoverage !== previous.backupCoverage || point.backupApproached !== previous.backupApproached || point.backupDate !== previous.backupDate;
  });
  const totalPending = reviews.overdue.length + reviews.today.length;
  return <PdfDocument title="Relatório de desempenho" subtitle={contestName + (contestRole ? ` · ${contestRole}` : '')}
    metadata={<><span><strong>Emitido em:</strong> {formatDate(today)}</span><span><strong>Período dos gráficos:</strong> {periodDays === 'all' ? 'Todo o período' : `Últimos ${periodDays} dias`} ({formatDate(startDate)} a {formatDate(today)})</span><span><strong>Agrupamento:</strong> {granularityLabel}</span></>}>
    <PdfSection title="Visão geral" description="Indicadores acumulados de todo o histórico do concurso ativo.">
      <div className="pdf-metrics">
        <PdfMetric label="Tempo estudado" value={formatMinutes(studiedMinutes)} detail={`${integer(completedSessions)} sessões concluídas`} />
        <PdfMetric label="Questões resolvidas" value={integer(questionTotals.total)} detail={`${integer(questionTotals.correct)} acertos · ${questionTotals.accuracy === null ? 'Sem respostas avaliáveis' : `${percent(questionTotals.accuracy)} de acerto`}`} />
        <PdfMetric label="Tópicos dominados" value={integer(progress.mastered)} detail={`${integer(progress.completed)} concluídos de ${integer(progress.total)} tópicos ativos`} />
        <PdfMetric label="Revisões pendentes" value={integer(totalPending)} detail={`${integer(reviews.overdue.length)} em atraso · ${integer(reviews.today.length)} para hoje`} />
      </div>
      <Distribution title="Distribuição das respostas" items={[
        { label: 'Acertos', value: questionTotals.correct, color: COLORS.green },
        { label: 'Erros', value: questionTotals.incorrect, color: COLORS.red },
        { label: 'Em branco', value: questionTotals.blank, color: COLORS.gray },
      ]} />
      <Distribution title="Situação dos tópicos ativos" items={[
        { label: 'Dominados', value: progress.mastered, color: COLORS.green },
        { label: 'Concluídos (sem dominar)', value: progress.completed - progress.mastered, color: COLORS.blue },
        { label: 'Em andamento', value: progress.inProgress, color: COLORS.gold },
        { label: 'Não iniciados', value: progress.total - progress.completed - progress.inProgress, color: COLORS.gray },
      ]} />
      <div className="pdf-metrics">
        <div className="pdf-panel"><h3>Cobertura do edital: {percent(progress.percent)}</h3><PdfBar value={progress.percent} /><p className="pdf-caption">Tópicos concluídos ou dominados.</p></div>
        <div className="pdf-panel"><h3>Tópicos em abordagem: {percent(progress.approachedPercent)}</h3><PdfBar value={progress.approachedPercent} /><p className="pdf-caption">Inclui também os tópicos em andamento.</p></div>
      </div>
      <p className="pdf-note">A taxa de acerto considera somente acertos e erros; questões em branco não entram no cálculo. Revisões futuras: {integer(reviews.upcoming.length)}.</p>
    </PdfSection>

    <PdfSection title="Evolução dos estudos" description="Séries do período e agrupamento selecionados na tela de desempenho.">
      <PdfSeriesChart title="Tempo planejado e realizado (min)" type="bar" points={studyData.map(point => ({ key: point.key, values: [point.studiedMinutes, point.plannedMinutes] }))}
        series={[{ label: 'Realizado', color: COLORS.blue }, { label: 'Planejado', color: COLORS.green }]} />
      <PdfSeriesChart title="Evolução da taxa de acerto" type="line" percent points={accuracyChart.map(point => ({ key: point.key, values: [point.accuracy] }))}
        series={[{ label: 'Taxa de acerto', color: COLORS.blue }]} note="Somente agrupamentos com questões avaliáveis." />
      <PdfSeriesChart title="Evolução da cobertura do edital" type="line" percent points={progressRows.map(point => ({ key: point.key, values: [point.coverage ?? point.backupCoverage] }))}
        series={[{ label: 'Cobertura', color: COLORS.blue }]} note={hasBackups ? 'Inclui pontos recuperados de backups; consulte as datas na tabela de evolução.' : undefined} />
      <PdfSeriesChart title="Evolução dos tópicos em abordagem" type="line" percent points={progressRows.map(point => ({ key: point.key, values: [point.approached ?? point.backupApproached] }))}
        series={[{ label: 'Em abordagem', color: COLORS.blue }]} note={hasBackups ? 'Inclui pontos recuperados de backups.' : undefined} />
    </PdfSection>

    <PdfSection title="Desempenho por disciplina" description="Questões e taxa de acerto de todas as disciplinas, no histórico completo.">
      {disciplineData.length ? <table className="pdf-table">
        <colgroup><col style={{ width: '38%' }} /><col span={4} style={{ width: '11%' }} /><col style={{ width: '18%' }} /></colgroup>
        <thead><tr><th>Disciplina</th><th className={num}>Total</th><th className={num}>Acertos</th><th className={num}>Erros</th><th className={num}>Branco</th><th className={num}>Acerto</th></tr></thead>
        <tbody>{disciplineData.map(d => <tr key={d.disciplineId}>
          <td><strong>{d.name}</strong></td><td className={num}>{integer(d.total)}</td><td className={num}>{integer(d.correct)}</td><td className={num}>{integer(d.incorrect)}</td><td className={num}>{integer(d.blank)}</td>
          <td className={num}><strong>{percent(d.accuracy)}</strong>{d.accuracy !== null && <PdfBar value={d.accuracy} />}</td>
        </tr>)}</tbody>
      </table> : <PdfEmpty>Nenhuma disciplina cadastrada.</PdfEmpty>}
      <p className="pdf-note">— indica ausência de respostas avaliáveis, não uma taxa de 0%.</p>
    </PdfSection>
    <PdfSection title="Progresso por disciplina" description="Tópicos ativos concluídos ou dominados em cada matéria.">
      {disciplineProgress.length ? <table className="pdf-table">
        <colgroup><col style={{ width: '46%' }} /><col span={2} style={{ width: '17%' }} /><col style={{ width: '20%' }} /></colgroup>
        <thead><tr><th>Disciplina</th><th className={num}>Tópicos</th><th className={num}>Concluídos</th><th className={num}>Progresso</th></tr></thead>
        <tbody>{disciplineProgress.map(d => <tr key={d.disciplineId}>
          <td><strong>{d.name}</strong></td><td className={num}>{integer(d.total)}</td><td className={num}>{integer(d.completed)}</td>
          <td className={num}><strong>{percent(d.percent)}</strong>{d.percent !== null && <PdfBar value={d.percent} />}</td>
        </tr>)}</tbody>
      </table> : <PdfEmpty>Nenhuma matéria cadastrada.</PdfEmpty>}
      <p className="pdf-note">— indica ausência de tópicos ativos.</p>
    </PdfSection>

    <PdfSection title="Conteúdos para reforçar" description="Até seis tópicos com as menores taxas de acerto, conforme a tela de desempenho.">
      {worstTopics.length ? <table className="pdf-table">
        <colgroup><col style={{ width: '45%' }} /><col span={4} style={{ width: '10%' }} /><col style={{ width: '15%' }} /></colgroup>
        <thead><tr><th>Tópico / disciplina</th><th className={num}>Total</th><th className={num}>Acertos</th><th className={num}>Erros</th><th className={num}>Branco</th><th className={num}>Acerto</th></tr></thead>
        <tbody>{worstTopics.map(t => <tr key={t.topicId}>
          <td><strong>{t.title}</strong><span className="pdf-secondary">{disciplines.get(t.disciplineId) ?? 'Disciplina não encontrada'}</span></td>
          <td className={num}>{integer(t.total)}</td><td className={num}>{integer(t.correct)}</td><td className={num}>{integer(t.incorrect)}</td><td className={num}>{integer(t.blank)}</td>
          <td className={num}><strong>{percent(t.accuracy)}</strong><PdfBar value={t.accuracy} color="red" /></td>
        </tr>)}</tbody>
      </table> : <PdfEmpty>Nenhum ponto crítico identificado.</PdfEmpty>}
    </PdfSection>

    <PdfSection title="Dados dos gráficos" description="Valores exatos para consulta, sem depender dos indicadores interativos da tela.">
      <h3 className="pdf-table-title">Tempo de estudo por agrupamento</h3>
      {timeRows.length ? <table className="pdf-table"><thead><tr><th>Início do agrupamento</th><th className={num}>Realizado (min)</th><th className={num}>Planejado (min)</th></tr></thead>
        <tbody>{timeRows.map(p => <tr key={p.key}><td>{formatDate(p.key)}</td><td className={num}>{integer(p.studiedMinutes)}</td><td className={num}>{integer(p.plannedMinutes)}</td></tr>)}</tbody></table> : <PdfEmpty>Sem tempo planejado ou realizado.</PdfEmpty>}
      {timeRows.length > 0 && <p className="pdf-note">Agrupamentos sem tempo planejado nem realizado foram omitidos desta tabela.</p>}
      <h3 className="pdf-table-title">Taxa de acerto por agrupamento</h3>
      {accuracyRows.length ? <table className="pdf-table"><colgroup><col style={{ width: '28%' }} /><col span={4} style={{ width: '14%' }} /><col style={{ width: '16%' }} /></colgroup>
        <thead><tr><th>Início do agrupamento</th><th className={num}>Total</th><th className={num}>Acertos</th><th className={num}>Erros</th><th className={num}>Branco</th><th className={num}>Acerto</th></tr></thead>
        <tbody>{accuracyRows.map(p => <tr key={p.key}><td>{formatDate(p.key)}</td><td className={num}>{integer(p.total)}</td><td className={num}>{integer(p.correct)}</td><td className={num}>{integer(p.incorrect)}</td><td className={num}>{integer(p.total - p.correct - p.incorrect)}</td><td className={num}>{percent(p.accuracy)}</td></tr>)}</tbody></table> : <PdfEmpty>Sem questões no período.</PdfEmpty>}
      <h3 className="pdf-table-title">Evolução dos tópicos</h3>
      {progressChanges.length ? <table className="pdf-table"><thead><tr><th>Início do agrupamento</th><th className={num}>Cobertura</th><th className={num}>Em abordagem</th><th>Origem</th></tr></thead>
        <tbody>{progressChanges.map(p => <tr key={p.key}><td>{formatDate(p.key)}</td><td className={num}>{percent(p.coverage ?? p.backupCoverage)}</td><td className={num}>{percent(p.approached ?? p.backupApproached)}</td><td>{p.backupDate ? `Backup de ${formatDate(p.backupDate)}` : 'Registro automático'}</td></tr>)}</tbody></table> : <PdfEmpty>Sem dados de progresso no período.</PdfEmpty>}
      {progressChanges.length > 0 && <p className="pdf-note">São exibidos o primeiro ponto, as mudanças e o último ponto. Registros automáticos sem mudança foram agrupados; as datas dos backups são indicadas separadamente.</p>}
    </PdfSection>
  </PdfDocument>;
}
