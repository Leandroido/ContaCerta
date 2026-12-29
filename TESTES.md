# Estrutura e Tipos de Testes — ContaCerta

Guia de referência da suíte de testes automatizados do **ContaCerta**, descrevendo ferramentas, tipos de teste, organização de diretórios, regras de isolamento/mock e comandos de execução.

---

## 1. Stack e Ambiente de Execução

- **Runner e Assertions:** **Vitest** (`vitest`, `@vitest/coverage-v8`) configurado em `vite.config.ts` (`environment: 'jsdom'`, `pool: 'vmThreads'`).
- **Testes de Interface:** **React Testing Library** (`@testing-library/react`), **user-event** (`@testing-library/user-event`) e matchers `@testing-library/jest-dom/vitest`.
- **Auditoria de Regras:** **ESLint** + `@firebase/eslint-plugin-security-rules` para validação estática de `firestore.rules`.
- **Setup Global (`src/test/setup.ts`):**
  - Executa `cleanup()` e limpa `window.sessionStorage` automaticamente após cada teste (`afterEach`).
  - Fornece stubs de ambiente ausentes no `jsdom`: `window.matchMedia`, `window.scrollTo`, `URL.createObjectURL`, `URL.revokeObjectURL` e mock de `virtual:pwa-register`.

---

## 2. Tipos de Testes

| Tipo | Onde fica | O que valida | Escopo / Mocks |
| :--- | :--- | :--- | :--- |
| **Unitários de Domínio (Utils)** | `src/utils/**/*.test.ts` e `tests/utils/*.test.ts` | Funções puras: cálculos em centavos (`*Cents`), alocação FIFO de dívidas, conversão encadeada de unidades, custos de receitas/kits, analytics, exportação/restauração (CSV/JSON/SQL) e validadores de entrada. | Sem mocks externos ou apenas datas/clock quando necessário. |
| **Unitários de Serviços e Mappers** | `src/services/**/*.test.ts` | Chamadas ao Firestore (`writeBatch`, `commitChunkedOps`, `runTransaction`, queries paginadas, listeners), Auth, Gmail API, exportação em Canvas/CSV, armazenamento local e mapeamento de documentos. | SDKs externos (`firebase/*`, `fetch`, `db`) mockados via `vi.mock` / `vi.fn`. |
| **Hooks de Estado e Regra de Tela** | `src/hooks/**/*.test.ts` e `.test.tsx` | Estado React, filtros, formulários de modais, rascunhos em segundo plano (`usePersistOnHide`), assinaturas do ledger, backup/restauração e gestão de equipe/configurações. | Testados com `renderHook`; serviços externos mockados quando aplicável. |
| **Componentes e Páginas** | `src/components/**/*.test.tsx` e `src/pages/*.test.tsx` | Comportamento interativo de páginas (`ProductsPage`, `SalesPage`, `SettingsPage`, `TeamAccessPage`), modais, banners e formulários isolados existentes. | Verificação pelo que o usuário vê e interage (`getByRole`, `getByLabelText`, `getByText`). |
| **Fluxos de Tela (Integração UI)** | `tests/ui/*.test.tsx` | Fluxos ponta a ponta dentro da página inteira: login/convites, visão geral e alertas, vendas e pagamentos, produtos/receitas/kits/configurações, compartilhamento de cobrança, cancelamento de modais e persistência em `visibilitychange`. | **Fronteira estrita:** mocka apenas `src/services/*` e APIs do navegador (`window.print`), executando hooks, utils e subcomponentes reais juntos. |
| **Segurança e Blueprint** | `tests/security/firestore-rules.test.ts` | Validação estrutural de `firestore.rules` contra `firebase-blueprint.json`: trava global `deny-all`, `email_verified`, RBAC por workspace (`admin`/`operator`/`viewer`), permissões Master, `affectedKeys().hasOnly` e validadores do cliente. | Leitura direta de `firestore.rules` e `firebase-blueprint.json` + execução dos validadores reais. |

---

## 3. Estrutura de Diretórios e Distribuição Atual

O `vite.config.ts` inclui automaticamente os padrões `src/**/*.test.{ts,tsx}` e `tests/**/*.test.{ts,tsx}` (**318 arquivos de teste** no repositório):

```text
├── src/
│   ├── test/
│   │   └── setup.ts                  # Setup global do Vitest, limpeza de DOM/sessionStorage e stubs do jsdom
│   ├── utils/**/*.test.ts            # 87 arquivos — testes co-localizados de funções puras e sub-módulos
│   ├── services/**/*.test.ts         # 87 arquivos — testes co-localizados de serviços e mappers
│   ├── hooks/**/*.test.ts(x)         # 69 arquivos — testes co-localizados de custom hooks
│   ├── components/**/*.test.tsx      # 59 arquivos — testes co-localizados de componentes e modais
│   └── pages/*.test.tsx              #  4 arquivos — ProductsPage, SalesPage, SettingsPage, TeamAccessPage
│
└── tests/
    ├── security/
    │   └── firestore-rules.test.ts   #  1 arquivo  — auditoria de regras Firestore x blueprint e validadores
    ├── ui/                           #  7 arquivos — fluxos completos de interface por jornada:
    │   ├── auth-and-invite.test.tsx
    │   ├── debt-share.test.tsx
    │   ├── form-modal-cancel.test.tsx
    │   ├── overview-and-alerts.test.tsx
    │   ├── persist-on-hide.test.tsx
    │   ├── products-and-settings.test.tsx
    │   └── sales-flow.test.tsx
    └── utils/                        #  4 arquivos — suítes integradas de domínio:
        ├── analytics-and-backup.test.ts
        ├── ledger.test.ts
        ├── local-origin.test.ts
        └── units-and-kits.test.ts
```

---

## 4. Diretrizes de Criação e Metas de Cobertura

Conforme definido no `AGENTS.md` (Seção 5) e na skill `.agents/skills/cobrir-testes/SKILL.md`:

- **Pirâmide enxuta para novos testes:**
  - Extraiu ou criou lógica pura/serviço em `src/utils/` ou `src/services/` → criar teste unitário correspondente.
  - Novo fluxo de interface → priorizar testes de página inteira em `tests/ui/*.test.tsx` em vez de pulverizar novos arquivos isolados para subcomponentes visuais.
- **Regras de mock em UI (`*.test.tsx`):** mockar apenas `src/services/*` e APIs do navegador; nunca mockar `src/hooks/*`, `src/utils/*` ou subcomponentes de `src/components/*`.
- **Foco em comportamento:** não testar classes CSS, textos puramente estáticos ou detalhes internos de implementação; nunca alterar código de produção apenas para satisfazer um teste.
- **Metas de cobertura (`npm run test:coverage`):**
  - `src/utils/`: mínimo de **90%** de linhas/branches.
  - `src/hooks/` e `src/services/`: mínimo de **75%** de linhas/branches.
  - `src/components/` e `src/pages/`: mínimo de **60%** nos fluxos principais com formulários e lógica condicional.
  - *(Arquivos em `src/types/`, `src/test/`, `src/main.tsx`, testes e barrels de re-exportação são excluídos da métrica no `vite.config.ts`.)*

---

## 5. Comandos Disponíveis

| Comando | O que executa |
| :--- | :--- |
| `npm test` | Inicia o Vitest em modo interativo (*watch*). |
| `npm run test:run` | Executa toda a suíte uma única vez (padrão de CI). |
| `npm run test:coverage` | Executa todos os testes gerando relatório de cobertura (`v8`, `--maxWorkers=2`). |
| `npm run lint:rules` | Valida `firestore.rules` com ESLint de segurança do Firebase. |
| `npm run check` | Pipeline completo: `lint` (`tsc --noEmit`) + `lint:rules` + `test:run` + `check:secrets` + `build`. |
