# Modelo oficial de PDF do estudaê

Use `PdfDocument` para novos documentos de impressão. Ele centraliza a identidade visual, cabeçalho, metadados, formato A4, paginação, tipografia e paleta clara (independente do tema ativo).

- `PdfSection`: seção com título e descrição.
- `PdfMetric` / `PdfBar`: indicadores numéricos e barras de progresso.
- `PdfSeriesChart`: gráficos vetoriais de barras ou linhas, sem animação nem dependência da dimensão da tela.
- `.pdf-table`: tabela com cabeçalhos repetidos e linhas que não se dividem entre páginas.

Monte um único documento como filho direto de `document.body` (por exemplo, com `createPortal`) e acione `window.print()` a partir do botão de exportação. O documento fica oculto na interface normal e substitui o restante do site durante a impressão. O usuário pode selecionar **Salvar como PDF** no diálogo do navegador.

Use os dados e as funções de domínio já existentes na tela para evitar divergências. Inclua unidades e período dos dados, identifique valores indisponíveis, preserve precisão e use tabelas quando os gráficos não exibirem cada valor. Não reproduza componentes interativos, informações de patente ou histórico de XP no relatório de desempenho.
