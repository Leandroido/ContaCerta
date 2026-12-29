# AGENTS.md — Guia Oficial de Engenharia e Operação

Este documento consolida as diretrizes oficiais de arquitetura, qualidade de código, tipagem, testes, documentação e segurança do projeto **ContaCerta** (React + TypeScript + Vite + Firebase). Ele serve como referência única tanto para o **Google AI Studio** quanto para agentes locais (**Google Antigravity**).

---

## 1. Stack e Restrições de Ambiente

- **Stack principal:** React 19, TypeScript (`strict`), Vite, Tailwind CSS (`@import "tailwindcss";` em `src/index.css`) e Firebase (Auth + Firestore).
- **Porta e iFrame:** O servidor de desenvolvimento roda na porta `3000` (`npm run dev`). Evitar `window.alert`, `window.confirm` nativo e `window.open` em fluxos críticos (preferir modais e componentes próprios da UI).
- **Estilização:** Usar exclusivamente classes utilitárias do **Tailwind CSS**. Não criar arquivos CSS separados por componente nem utilizar estilos inline desnecessários.
- **Variáveis de ambiente e segredos:**
  - Variáveis expostas ao cliente Vite devem usar o prefixo `VITE_` (ex.: `VITE_FIREBASE_*` para uso local fora do AI Studio).
  - No Google AI Studio, o Firebase é carregado de `firebase-applet-config.json`.
  - Documentar nomes de variáveis em `.env.example` sem valores secretos reais.
  - Nunca hardcodar chaves privadas ou tokens no código-fonte.
  - Validar ausência de vazamentos com `npm run check:secrets`.
- **Full-Stack (quando aplicável):** Caso rotas de backend (`/api/*`) sejam necessárias, usar `server.ts` com Express e `vite.middlewares` em desenvolvimento (`"dev": "tsx server.ts"`), nunca montando Express dentro de `vite.config.ts`.

---

## 2. Arquitetura e Separação de Responsabilidades (SRP)

Manter arquivos curtos, previsíveis e fáceis de entender em segundos por uma única pessoa:

- `src/components/`: Apenas interface visual (UI), modais, gráficos e eventos simples, sem chamadas diretas ao banco ou APIs externas.
- `src/pages/`: Composição das telas principais conectadas aos hooks de negócio e controle de fluxo de seção.
- `src/hooks/`: Lógica de estado, efeitos colaterais, filtros, persistência temporária em segundo plano (`usePersistOnHide`) e regras de tela extraídas dos componentes.
- `src/context/`: Provedores globais de contexto React (ex.: autenticação e workspace ativo em `AuthContext.tsx`).
- `src/services/`: Comunicação externa isolada da UI (Firebase Auth/Firestore por workspace, Gmail API, Gemini API, exportações, logs e storage).
- `src/types/`: Interfaces, contratos e tipos TypeScript centralizados.
- `src/utils/`: Funções puras de domínio (cálculos financeiros em centavos, FIFO, conversão de unidades, custos de receitas/kits, analytics, backup e validações).
- `src/test/` e `tests/`: Configuração global de testes (`src/test/setup.ts`) e suítes organizadas por domínio (`tests/utils`, `tests/ui`, `tests/security`), além de testes co-localizados (`*.test.ts`).

---

## 3. Clean Code Pragmático, Limites de Tamanho e Anti-Overengineering

- **Limites Estritos de Tamanho por Camada (SRP) (`wc -l` incluindo JSDoc):**
  - Componentes e Páginas (`src/components/`, `src/pages/`): **máximo de 150 linhas**.
  - Hooks (`src/hooks/`): **máximo de 120 linhas**.
  - Services e Utils (`src/services/`, `src/utils/`): **máximo de 100 linhas** por arquivo.
  - **Isentos de teto:** `src/types/`, `src/test/` e arquivos de teste (`*.test.ts`, `*.test.tsx`).
- **Refatoração em Lotes:** Quando houver necessidade de refatorar arquivos existentes acima do limite, utilizar a skill `.agents/skills/refatorar-clean-code/SKILL.md`, executando **1 lote de até 10 arquivos por turno/resposta** (agrupados por módulo/camada coesa e escrevendo **1 arquivo por vez**, priorizando os arquivos mais recentes ou mais extensos) e sempre **parando ao concluir o lote** com um resumo e o prompt do próximo lote (sem acionar `cobrir-testes` no mesmo lote).
- **Fatiamento Obrigatório:** Nunca criar arquivos monolíticos nem misturar JSX, estado e chamadas externas. Ao atingir os limites acima, extrair imediatamente tipos (`src/types/`), chamadas externas (`src/services/`), regras de estado (`src/hooks/`), cálculos/mappers puros (`src/utils/`) ou subcomponentes (`src/components/`).
- **Nomes Autoexplicativos:** Usar nomes claros e consistentes que revelem a intenção sem exigir leitura da implementação. Evitar abreviações obscuras.
- **Fluxo Linear (Early Return):** Validar erros, permissões e estados vazios no início das funções para evitar blocos `if/else` aninhados.
- **Anti-Overengineering:**
  - Não criar abstrações genéricas, fábricas ou camadas para cenários hipotéticos.
  - Preferir soluções simples em TypeScript puro e recursos nativos do React antes de adicionar novas dependências.
  - Só instalar pacotes npm quando estritamente necessário, mantendo compatibilidade de peer dependencies.
- **Preservação de Comportamento:** Refatorações devem manter 100% das funcionalidades existentes intactas e sem regressões.
- **UI Limpa:** Não inserir logs técnicos, telemetria ou indicadores de debug na interface do usuário final (exceto telas administrativas explicitamente previstas no projeto).

---

## 4. Tipagem TypeScript Estrita

- **Proibido `any`:** Nunca utilizar `any`. Definir `interface` ou `type` explícitos para props, estados complexos, payloads e respostas de API (ou `unknown` com narrowing seguro).
- **Organização:** Manter todos os `import` no topo do arquivo e usar apenas estruturas/enums padrão do TypeScript ou literal unions tipadas.
- **Padrões de Domínio:**
  - Valores monetários são sempre manipulados como inteiros em centavos (`*Cents`) para evitar imprecisões de ponto flutuante.
  - Datas de negócio seguem o padrão ISO `YYYY-MM-DD`.
- **Verificação:** Todo código deve passar sem erros em `npm run lint` (`tsc --noEmit`).

---

## 5. Padrão de Testes Automatizados (Vitest + React Testing Library)

- **Ferramentas exclusivas:** **Vitest**, **React Testing Library** (`@testing-library/react`) e **user-event** (`@testing-library/user-event`).
- **Pirâmide Enxuta (Evitar Pulverização):**
  1. **Testes Unitários Puros (`src/utils/*.test.ts`, `src/services/*.test.ts` e `tests/utils/*.test.ts`):** Testam regras de negócio, cálculos em centavos, FIFO, conversões de unidades, custos de receitas/kits e chamadas mockadas do Firebase sem DOM (`jsdom`). Sempre criar testes aqui quando extrair lógica pura ou serviços.
  2. **Testes de Fluxo de Tela (`tests/ui/*.test.tsx`):** Testam a **página inteira** (vendas, clientes, pagamentos, produtos/receitas/kits, ingredientes, relatórios e configurações) simulando o comportamento real do usuário (carregamento, digitação, atalhos de teclado, cliques, modais e envio). **Não criar** novos arquivos de teste isolados para subcomponentes visuais ou hooks de tela quando o fluxo já puder ser validado na página.
- **Fronteira Estrita de Mock:**
  - Em testes de UI (`*.test.tsx`), mockar **somente** `src/services/*` e APIs do navegador (`window.print`).
  - É **proibido** mockar `src/hooks/*`, `src/utils/*` ou subcomponentes de `src/components/*` dentro de testes de página — deixe os hooks e componentes reais rodarem juntos.
- **Foco em Comportamento:**
  - Buscar elementos como o usuário vê (`getByRole`, `getByLabelText`, `getByText`).
  - Não testar detalhes internos de implementação, estado privado, classes CSS ou textos puramente estáticos.
  - Nunca alterar código de produção (`src/`) apenas para fazer um teste passar.
- **Isolamento:** Garantir limpeza de DOM e storages (`sessionStorage`/`localStorage`) entre testes (via `src/test/setup.ts`).
- **Metas Pragmáticas de Cobertura (`npm run test:coverage`):**
  - `src/utils/`: mínimo de **90%** de linhas/branches.
  - `src/hooks/` e `src/services/`: mínimo de **75%** de linhas/branches (cobertos indiretamente pelos testes de página ou diretamente quando houver lógica complexa).
  - `src/components/` e `src/pages/`: mínimo de **60%** nos fluxos principais com formulários e regras condicionais.
  - Para auditar e preencher lacunas de cobertura de forma iterativa em tarefas dedicadas a testes, utilizar a skill `.agents/skills/cobrir-testes/SKILL.md` (atuando apenas em arquivos `*.test.*`, sem refatorar código de produção durante os ciclos).

---

## 6. Documentação (JSDoc e README.md)

### Regras de JSDoc
- Documentar com **JSDoc em português**, de forma concisa e objetiva:
  - Componentes principais, páginas e modais (`src/components/`, `src/pages/`).
  - Custom hooks (`src/hooks/`).
  - Serviços e funções de integração (`src/services/`).
  - Funções puras e validadores de domínio (`src/utils/`).
  - Contratos e tipos centrais que exijam contexto de regra de negócio (`src/types/`).
- Descrever **o quê** e **por quê** (intenção, regras como FIFO, congelamento de custo/snapshots em vendas ou persistência em `visibilitychange`), evitando comentários óbvios linha a linha.

### Regras do `README.md`
- Manter o `README.md` na raiz sincronizado sempre que houver mudança estrutural, novos scripts, variáveis de ambiente ou regras de negócio relevantes, preservando as seções:
  1. **Visão Geral**
  2. **Como Rodar e Testar**
  3. **Arquitetura e Pastas**
  4. **Fluxo Principal de Dados**
  5. **Pontos de Atenção**

### Regras do `MAPA_TECNICO.md` e `MANUAL_USUARIO.md`
- Sempre que uma nova funcionalidade, tela, integração ou alteração de fluxo de dados for concluída:
  - Atualizar `MAPA_TECNICO.md` vinculando a funcionalidade aos arquivos correspondentes (`Página -> Hook -> Service -> Util -> Coleção`).
  - Atualizar `MANUAL_USUARIO.md` em linguagem simples caso o fluxo de uso na interface tenha mudado.
- Em lotes de refatoração limitados a 10 arquivos, caso os documentos (`README.md`, `MAPA_TECNICO.md`, `MANUAL_USUARIO.md`) não caibam no lote, atualizá-los em um lote próprio de documentação ao final.
