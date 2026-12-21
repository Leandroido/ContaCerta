# AGENTS.md — Guia Oficial de Engenharia e Operação

Este documento consolida as diretrizes oficiais de arquitetura, qualidade de código, tipagem, testes, documentação e segurança do projeto **ContaCerta** (React + TypeScript + Vite + Firebase). Ele serve como referência única tanto para o **Google AI Studio** quanto para agentes locais (**Google Antigravity**).

---

## 1. Stack e Restrições de Ambiente

- **Stack principal:** React 19, TypeScript (`strict`), Vite, Tailwind CSS (`@import "tailwindcss";` em `src/index.css`) e Firebase (Auth + Firestore).
- **Porta e iFrame:** O servidor de desenvolvimento roda na porta `3000` (`npm run dev`). Evitar `window.alert`, `window.confirm` nativo e `window.open` em fluxos críticos (preferir modais e componentes próprios da UI).
- **Estilização:** Usar exclusivamente classes utilitárias do **Tailwind CSS**. Não criar arquivos CSS separados por componente nem utilizar estilos inline desnecessários.
- **Variáveis de ambiente e segredos:**
  - Variáveis expostas ao cliente Vite devem usar o prefixo `VITE_`.
  - Documentar nomes de variáveis em `.env.example` sem valores secretos reais.
  - Nunca hardcodar chaves privadas ou tokens no código-fonte.
  - Validar ausência de vazamentos com `npm run check:secrets`.
- **Full-Stack (quando aplicável):** Caso rotas de backend (`/api/*`) sejam necessárias, usar `server.ts` com Express e `vite.middlewares` em desenvolvimento (`"dev": "tsx server.ts"`), nunca montando Express dentro de `vite.config.ts`.

---

## 2. Arquitetura e Separação de Responsabilidades (SRP)

Manter arquivos curtos, previsíveis e fáceis de entender em segundos por uma única pessoa:

- `src/components/`: Apenas interface visual (UI), modais, gráficos e eventos simples, sem chamadas diretas ao banco ou APIs externas.
- `src/pages/`: Composição das telas principais conectadas aos hooks de negócio e controle de fluxo de seção.
- `src/hooks/`: Lógica de estado, efeitos colaterais, filtros, persistência temporária em segundo plano e regras de tela extraídas dos componentes.
- `src/context/`: Provedores globais de contexto React (ex.: autenticação em `AuthContext.tsx`).
- `src/services/`: Comunicação externa isolada da UI (Firebase Auth/Firestore, Gmail API, Gemini API, exportações, logs e storage).
- `src/types/`: Interfaces, contratos e tipos TypeScript centralizados.
- `src/utils/`: Funções puras de domínio (cálculos financeiros em centavos, FIFO, conversão de unidades, custos de receitas/kits, analytics, backup e validações).
- `src/test/` e `tests/`: Configuração global de testes (`src/test/setup.ts`) e suítes organizadas por domínio (`tests/utils`, `tests/ui`, `tests/security`), além de testes co-localizados (`*.test.ts` / `*.test.tsx`).

---

## 3. Clean Code Pragmático, Limites de Tamanho e Anti-Overengineering

- **Limites Estritos de Tamanho por Camada (SRP):**
  - Componentes e Páginas (`src/components/`, `src/pages/`): **máximo de 150 linhas**.
  - Hooks (`src/hooks/`): **máximo de 120 linhas**.
  - Services e Utils (`src/services/`, `src/utils/`): **máximo de 100 linhas** por arquivo.
- **Fatiamento Obrigatório:** Nunca criar arquivos monolíticos nem misturar JSX, estado e chamadas externas. Ao atingir os limites acima, extrair imediatamente tipos (`src/types/`), chamadas externas (`src/services/`), regras de estado (`src/hooks/`), cálculos puros (`src/utils/`) ou subcomponentes (`src/components/`).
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

- **Ferramentas exclusivas:** **Vitest**, **React Testing Library** (`@testing-library/react`, incluindo `renderHook` para hooks) e **user-event** (`@testing-library/user-event`).
- **Cobertura Obrigatória na Extração:** Para cada novo arquivo criado ou extraído em `src/utils/`, `src/services/` ou `src/hooks/`, criar imediatamente um arquivo de teste correspondente (`NomeDoArquivo.test.ts` ou `.test.tsx`).
- **Localização:** Manter arquivos de teste próximos ao código testado (`NomeDoArquivo.test.ts` ou `.test.tsx` em `src/`) ou nas pastas equivalentes em `tests/` (ambos cobertos por `vite.config.ts`).
- **Prioridade de Cobertura:**
  1. Funções puras (`src/utils/`).
  2. Regras de negócio e estado (`src/hooks/` e `src/services/`).
  3. Fluxos principais da UI (comportamento visível ao usuário).
- **Mocks:** Sempre mockar chamadas externas (Firebase, Gmail API, Gemini API, etc.) com `vi.mock` ou `vi.fn()`.
- **Foco em comportamento:** Não testar detalhes internos de implementação, estado privado ou classes/estilos CSS.
- **Isolamento:** Garantir limpeza de DOM e storages (`sessionStorage`/`localStorage`) entre testes (via `src/test/setup.ts`).
- **Metas Pragmáticas de Cobertura (`npm run test:coverage`):**
  - `src/utils/`: mínimo de **90%** de linhas/branches.
  - `src/hooks/` e `src/services/`: mínimo de **75%** de linhas/branches.
  - `src/components/` e `src/pages/`: mínimo de **60%** em componentes com lógica/formulários.
  - Para auditar e preencher lacunas de cobertura de forma iterativa e controlada, utilizar a skill `.agents/skills/cobrir-testes/SKILL.md`.

---

## 6. Documentação (JSDoc e README.md)

### Regras de JSDoc
- Documentar com **JSDoc em português**, de forma concisa e objetiva:
  - Componentes principais, páginas e modais (`src/components/`, `src/pages/`).
  - Custom hooks (`src/hooks/`).
  - Serviços e funções de integração (`src/services/`).
  - Funções puras e validadores de domínio (`src/utils/`).
  - Contratos e tipos centrais que exijam contexto de regra de negócio (`src/types/`).
- Descrever **o quê** e **por quê** (intenção, regras como FIFO, congelamento de custo ou persistência em `visibilitychange`), evitando comentários óbvios linha a linha.

### Regras do `README.md`
- Manter o `README.md` na raiz sempre sincronizado sempre que houver mudança estrutural, novos scripts, variáveis de ambiente ou regras de negócio relevantes, preservando as seções:
  1. **Visão Geral**
  2. **Como Rodar e Testar** (comandos e variáveis `.env` esperadas sem segredos)
  3. **Arquitetura e Pastas**
  4. **Fluxo Principal de Dados**
  5. **Pontos de Atenção** (regras críticas de domínio e segurança)

### Regras do `MAPA_TECNICO.md` e `MANUAL_USUARIO.md`
- Sempre que uma nova funcionalidade, tela, integração ou alteração de fluxo de dados for concluída:
  - Atualizar `MAPA_TECNICO.md` vinculando a funcionalidade aos arquivos correspondentes (`Página -> Hook -> Service -> Util -> Coleção`).
  - Atualizar `MANUAL_USUARIO.md` em linguagem simples caso o fluxo de uso na interface tenha mudado.
- Em tarefas de investigação ou manutenção, consultar primeiro o `MAPA_TECNICO.md` para localizar os arquivos-alvo sem varrer o repositório inteiro.

---

## 7. Segurança, Firebase e Persistência

- **Banco e Regras:** Respeitar rigorosamente o schema em `firebase-blueprint.json` e as validações de `firestore.rules` (autenticação obrigatória, `email_verified == true`, RBAC por empresa e whitelist de campos com `hasOnly`).
- **Validação Defensiva:** Validar entradas no cliente e nas regras de segurança; nunca enfraquecer regras de acesso para contornar erros.
- **Persistência em segundo plano (PWA):** Estados de formulários e navegação em andamento devem usar o hook `usePersistOnHide` (`visibilitychange` + `sessionStorage`) para recuperação transparente caso o navegador móvel encerre o processo em segundo plano.

---

## 8. Fluxo de Trabalho e Verificação para Agentes

Antes de finalizar qualquer tarefa de código:

1. **Auditoria de Tamanho:** Verificar se algum arquivo criado ou alterado ultrapassou os limites de linhas da Seção 3 (`find src -type f \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" | xargs wc -l | sort -nr`).
2. **Ler antes de editar:** Inspecionar os arquivos-alvo para preservar contratos, estilo e regras existentes.
3. **Alterações cirúrgicas:** Modificar apenas o necessário sem refatorar código saudável não relacionado à demanda.
4. **Nunca travar com dev server:** Agentes de terminal não devem iniciar processos contínuos (`npm run dev`, `npx vite` ou watchers).
5. **Validação obrigatória:**
   - Atalho único: `npm run check` (executa `lint`, `lint:rules`, `test:run`, `check:secrets` e `build` em sequência), ou individualmente:
     - `npm run lint` (`tsc --noEmit` em modo `strict`)
     - `npm run lint:rules` (`eslint firestore.rules`)
     - `npm run test:run` (execução única da suíte Vitest)
     - `npm run check:secrets` (auditoria de `.gitignore` e segredos)
     - `npm run build` (bundle de produção)
6. **Comunicação de código:** Quando exibir trechos de código na resposta, indicar o caminho completo do arquivo antes do bloco (ex.: `// src/hooks/usePersistOnHide.ts`).

---

## 9. Gestão de Dependências e Pacotes

- **Gatilho obrigatório:** Sempre que adicionar, remover ou alterar versões no `package.json`, ou ao encontrar erros/warnings de `peerDependencies` no terminal, acione imediatamente a skill `auditar-dependencias` (`.agent/skills/auditar-dependencias/SKILL.md`).
- **Lockfile:** Mantenha o `package-lock.json` sempre sincronizado e versionado no Git; nunca utilize `--force` ou `--legacy-peer-deps` para ignorar conflitos.
- **Validação:** Após qualquer ajuste de pacotes, garanta que `npm run check` (e os testes/build existentes) passem antes de encerrar a tarefa.

---

## 10. Eficiência e Economia de Contexto

- Leia apenas os arquivos diretamente relacionados à tarefa; não varra o projeto inteiro sem necessidade.
- Nunca leia `package-lock.json`, `node_modules/` ou arquivos gerados em `dist/`.
- Ao alterar um arquivo existente, mostre/edite apenas o trecho necessário em vez de reescrever arquivos longos sem mudança.
