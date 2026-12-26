# estudaê — Dashboard de Estudos

Dashboard web para organizar e acompanhar estudos para concursos públicos. O
projeto nasceu com foco no concurso do Banco do Nordeste (BNB), mas permite
criar e alternar entre diferentes concursos, incluindo concursos
personalizados com edital verticalizado.

## Funcionalidades

- Cadastro, login e edição de perfil com autenticação JWT.
- Seleção de concurso a partir de modelos predefinidos ou de um concurso
  personalizado.
- Importação de edital verticalizado em texto ou arquivo e geração automática
  de disciplinas e tópicos para o ciclo de estudos.
- Visão geral com metas, progresso, sequência de estudos e desempenho.
- Calendário mensal, semanal e diário para planejar e reagendar sessões.
- Ciclo contínuo de estudos: 80% de sessões para conhecimentos específicos e
  20% para conhecimentos básicos, com posição preservada pelo histórico de sessões concluídas.
- Cronômetro de estudo com pausa, retomada, modo foco e anotações.
- Registro de questões, métricas de acerto e identificação de questões não
  classificadas.
- Caderno de erros com classificação, evolução e tarefas de revisão espaçada.
- Revisões organizadas por vencimento, com ações de concluir, adiar e reabrir.
- Simulados com folha de respostas, resultado e caderno de erros.
- Gerenciamento hierárquico de disciplinas, tópicos e subtópicos.
- Relatórios por dia, semana ou mês e exportação em PDF com indicadores, gráficos e tabelas de desempenho.
- Configuração de metas, tema, data da prova, intervalos de revisão e backup
  ou restauração dos dados em JSON.

O ciclo avança somente ao concluir uma sessão iniciada pelo botão do ciclo.
Revisões espaçadas e sessões manuais do calendário continuam independentes.
Planos semanais e metadados antigos são mantidos para compatibilidade de backups;
sessões automáticas antigas sem execução ou edição deixam de gerar obrigações.

## Stack

### Frontend

- React 19 e TypeScript.
- Vite e Tailwind CSS 4.
- React Router e Lucide React.
- Recharts para gráficos.
- Zod para validação de dados e backups.

### Backend

- Servidor HTTP Node.js em TypeScript.
- API REST em `/api`.
- JWT para autenticação e bcrypt para hash de senhas.
- SQLite local usando `node:sqlite` como padrão.
- MongoDB Atlas opcional quando `MONGODB_URI` estiver configurada.
- Criptografia AES-256-GCM para dados sensíveis armazenados no backend.

O frontend mantém uma cópia reativa do workspace em memória e persiste as
alterações no backend por lotes. Um cache local no `localStorage` permite
recuperar o workspace quando a rede estiver indisponível; a sincronização é
retomada quando a API volta a responder.

## Requisitos

- Node.js 22 ou superior.
- npm.
- MongoDB acessível apenas se o modo MongoDB for utilizado.

## Configuração local

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Crie o arquivo de ambiente:

   ```bash
   cp .env.example .env
   ```

3. Para o uso padrão, mantenha o SQLite local. Gere dois segredos independentes
   com `openssl rand -hex 32` e preencha as duas chaves no `.env`.

   ```dotenv
   PORT=8081
   NODE_ENV=development
   JWT_SECRET=<primeiro-valor>
   DATA_ENCRYPTION_KEY=<segundo-valor>
   ```

   O banco será criado em `data/bnb_estudos.sqlite` por padrão. Para usar
   MongoDB, preencha `MONGODB_URI`; nesse caso, o backend seleciona
   automaticamente os repositórios MongoDB.

4. Inicie o frontend em desenvolvimento:

   ```bash
   npm run dev
   ```

   Acesse a URL exibida pelo Vite, normalmente
   [http://localhost:5173](http://localhost:5173). As requisições `/api` são
   encaminhadas pelo servidor de desenvolvimento.

### Variáveis de ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `PORT` | Não | Porta do servidor Node. O padrão é `3000`. |
| `NODE_ENV` | Não | Ambiente de execução. |
| `DB_PATH` | Não | Caminho do arquivo SQLite. |
| `MONGODB_URI` | No Vercel | URI do MongoDB persistente. Fora do Vercel, quando ausente, o servidor usa SQLite. |
| `JWT_SECRET` | Sim | Segredo aleatório de pelo menos 32 bytes, usado para assinar tokens. |
| `DATA_ENCRYPTION_KEY` | Sim | Chave estável dos dados e índices cifrados, independente do segredo JWT. |
| `TRUSTED_PROXY_IPS` | Não | IPs dos proxies que gerenciam `X-Forwarded-For`, separados por vírgulas. No Vercel, a identificação usa o cabeçalho gerenciado pela plataforma. |
| `JWT_ISSUER` | Não | Emissor do token JWT. |
| `JWT_AUDIENCE` | Não | Público do token JWT. |
| `JWT_EXPIRES_IN` | Não | Validade do token em segundos; padrão de 1 dia, com máximo de 7 dias. |
| `SEED_FILE_PATH` | Não | Caminho do workspace inicial em JSON. |
| `DEFAULT_USER_EMAIL` | Não | E-mail opcional do usuário inicial. |
| `DEFAULT_USER_PASSWORD` | Não | Senha opcional do usuário inicial. |
| `DEFAULT_USER_NAME` | Não | Nome do usuário inicial. |
| `GEMINI_API_KEY` | Para flashcards com IA | Chave de servidor do Gemini, com acesso à geração de conteúdo e Google Search. |

Ao atualizar uma instalação existente, configure `DATA_ENCRYPTION_KEY` com o
valor efetivamente usado para cifrar os dados anteriormente. Se a instalação
antiga derivava a chave a partir de `JWT_SECRET`, use o mesmo valor para manter
o acesso aos dados. Preserve também o segredo de assinatura anterior para
manter válidos os JWTs já emitidos. Gere uma chave de dados independente e um
novo segredo de assinatura somente em uma migração planejada. Trocar a chave
de dados requer recifrar os registros e reconstruir os índices cegos. Faça e
verifique um backup antes da migração.

Em produção, sirva a aplicação por HTTPS para que o navegador envie o cookie de
sessão. Instâncias que atendem a mesma implantação devem compartilhar o banco
e as chaves. Na hospedagem Vercel, configure o MongoDB antes de publicar.

Nunca versionar `.env`, senhas, tokens ou chaves de APIs. O arquivo
`.env.example` contém apenas valores ilustrativos.

## Scripts

```bash
npm run dev        # servidor de desenvolvimento Vite
npm run build      # frontend, servidor SSR e handler da API
npm run start      # servidor de produção a partir de dist-server
npm run preview    # pré-visualização do build do frontend
npm run typecheck  # verificação de tipos TypeScript
npm run lint       # ESLint
npm run test       # testes com Vitest
npm run test:watch # testes em modo watch
npm run test:gemini # teste real opcional com Gemini; requer chave e rede (usa dados sintéticos)
npx playwright install chromium  # instalação inicial do navegador de teste
npm run test:e2e   # testes de interface com API local e SQLite em memória
```

## Docker

O `Dockerfile` gera uma imagem multiestágio com frontend compilado e backend
Node.js. O `docker-compose.yml` publica a aplicação na porta `8081` e monta
`./data` para preservar o banco SQLite fora do contêiner.

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f
docker compose stop
docker compose start
```

Depois de subir o serviço, acesse
[http://localhost:8081](http://localhost:8081). O endpoint
`/api/health` e o endpoint `/health` podem ser usados para verificar a
disponibilidade.

## Desempenho e operação

O build gera o HTML público da tela inicial e o esqueleto de carregamento. O navegador monta os controles e carrega os dados privados após a autenticação. A CDN da Vercel usa as regras de `vercel.json` para os arquivos versionados em `/assets/` e as fontes locais. O servidor Node aplica Gzip quando o navegador aceita.

Para executar duas réplicas locais com Nginx e Redis, configure `MONGODB_URI`, `JWT_SECRET` e `DATA_ENCRYPTION_KEY` e rode `docker compose -f docker-compose.scale.yml up -d --build`. Use um replica set MongoDB com suporte a transações. O serviço escuta no loopback, na porta configurada por `PORT` ou 8080. O modo padrão com SQLite continua com uma instância. Ao publicar, mantenha as réplicas na região do banco, use HTTPS e configure a cadeia de proxies confiáveis conforme a rede real. O endereço de proxy no Compose vale apenas para a rede interna desse arquivo.

Com MongoDB e `REDIS_URL`, o cache guarda resumos de concursos cifrados por até cinco minutos. A chave muda a cada revisão do documento. Falhas de cache usam o banco. A fila de IA em memória aceita quatro execuções e doze esperas por processo. O tempo máximo na fila é de oito segundos. Trabalhos pendentes são perdidos ao reiniciar o processo.

Em produção, o navegador envia LCP e INP em milissegundos e CLS sem unidade a `POST /api/vitals`. Os registros `[RUM]` contêm apenas nome e valor da métrica. Calcule o percentil 75 de cada métrica separadamente. O OpenTelemetry exporta para o console os spans da API a partir de 500 ms, sem parâmetros da URL nem conteúdo da requisição.

## API

Rotas públicas:

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`

Rotas autenticadas, usando `Authorization: Bearer <token>`:

- `GET`, `PATCH` e `DELETE /api/auth/me`
- `GET /api/study-data`
- `POST /api/study-data/batch`
- `PUT /api/study-data/workspace`
- `POST /api/study-data/reset`
- `POST /api/study-data/table/:table`
- `GET /api/study-data/table/:table?limit=50&offset=0` retorna `data`, `total`, `limit` e `offset`. O limite vai de 1 a 100. No SQLite, questões e erros usam paginação na consulta. As demais tabelas e o documento cifrado do MongoDB usam recorte em memória. A sincronização offline mantém a leitura integral.
- `POST /api/study-data/error-notes/flashcards/generate` aceita `Accept: application/x-ndjson` para prévias incrementais. Os eventos com `text` alimentam a prévia. Texto vazio limpa a tentativa anterior. Apenas o lote final com `cards` pode ser salvo. O cliente também aceita uma resposta JSON sem prévia.

Quando uma banca é selecionada nas configurações do concurso, a geração pesquisa primeiro provas e pegadinhas com Google Search, usa apenas observações com fontes e submete cada cartão à revisão independente. Sem banca, não há etapa de pesquisa. As três etapas usam `thinkingLevel: MEDIUM` no Gemini 3; os modelos Gemini 2.5 de fallback usam um orçamento de 4096 tokens de raciocínio, pois não oferecem o nível nominal. O processamento completo tem um limite de 105 segundos, antes do limite de 120 segundos da função.

Para trabalhar com mais de um concurso, o cliente envia o cabeçalho opcional
`X-Contest-Id`. Cada workspace é isolado por usuário e por escopo de concurso.

## Qualidade

Os testes ficam em `src/test` e cobrem domínio, serviços, componentes,
persistência e backend. Antes de abrir uma contribuição, execute:

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Estrutura principal

```text
src/
  components/  componentes reutilizáveis da interface
  domain/      regras de negócio e cálculos
  screens/     telas da aplicação
  services/    autenticação, sincronização, agenda e backups
  db/          workspace em memória, tipos e dados iniciais
  test/        testes automatizados
server/
  controllers/ endpoints da API
  services/    autenticação e dados de estudo
  repositories/ SQLite e MongoDB
  database/    schema e inicialização
  security/    JWT, hash e criptografia
```

## Licença e dados

Este projeto é de uso pessoal. Os dados de estudo pertencem ao usuário e não
devem ser incluídos no repositório. Arquivos locais de dados, builds, segredos
e a pasta `docs/` são ignorados pelo Git.
