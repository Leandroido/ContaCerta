---
name: cobrir-testes
description: Executa análise de cobertura do Vitest de forma controlada, cria ou consolida testes pragmáticos de fluxo e domínio e valida com npm run check sem alterar código de produção.
---

# Objetivo
Garantir cobertura de testes consistente e rápida nas regras de domínio (`utils`/`services`) e nos fluxos reais de tela (`tests/ui`) do **ContaCerta**, respeitando rigorosamente o `AGENTS.md`.

# Metas Pragmáticas de Cobertura (Critério de Parada)
- **`src/utils/`**: mínimo de **90%** de linhas/branches (regras puras em centavos, FIFO, conversões de unidades, custos de receitas/kits, analytics, backup e validações).
- **`src/hooks/` e `src/services/`**: mínimo de **75%** de linhas/branches (cobertos pelos fluxos de tela ou testes diretos de serviços mockados).
- **`src/components/` e `src/pages/`**: mínimo de **60%** nos fluxos principais com formulários e lógica condicional (ignorar componentes puramente estáticos/visuais).

# Regras Rígidas de Qualidade (Obrigatórias)
1. **Fronteira Estrita de Mock:** Em testes de UI (`*.test.tsx`), mockar **somente** `src/services/*` e APIs do navegador (`window.print`). É **proibido** mockar `src/hooks/*`, `src/utils/*` ou subcomponentes de `src/components/*`.
2. **Priorizar Fluxo de Página:** Ao testar interface, renderize a **página inteira** com `userEvent` em vez de criar arquivos separados para subcomponentes.
3. **Nunca Editar Produção:** É estritamente **proibido** modificar arquivos em `src/` (exceto `*.test.*`) ou acionar `refatorar-clean-code` durante ciclos de teste. Se encontrar um bug real no código de produção, registre-o no resumo final para o usuário decidir.
4. **Sem Paranoia:** Não testar CSS, textos estáticos ou detalhes internos de estado/implementação.

# Passo a Passo Iterativo (Loop Controlado)
1. **Medição Inicial:**
   - Execute `npm run test:coverage` no terminal.
   - Liste apenas os arquivos críticos abaixo das metas, ordenados por prioridade (`utils` -> `services` -> fluxos de `pages`).
   - Se todos os arquivos relevantes já atingiram as metas, informe o resumo final e encerre.
2. **Seleção do Alvo (1 fluxo ou até 2 arquivos por ciclo):**
   - Escolha **1 fluxo de página** ou **2 arquivos puros** (`utils`/`services`) abaixo da meta.
   - Leia o código-fonte e as linhas descobertas (`Uncovered Line #s`) no relatório.
3. **Criação ou Consolidação dos Testes:**
   - Escreva ou consolide **apenas** arquivos `*.test.ts` / `*.test.tsx` usando **Vitest**, **React Testing Library** e **user-event**.
   - Cubra ações reais: carregamento, digitação, atalhos de teclado, cliques, abertura/fechamento de modais, cálculos em centavos, FIFO, vendas, pagamentos, receitas/kits e restrições de RBAC por workspace.
4. **Validação da Iteração:**
   - Rode `npx vitest run` nos arquivos alterados para validar rapidamente.
   - Se um teste falhar por erro de seletor ou setup do mock, corrija apenas o teste.
5. **Trava de Segurança:**
   - Execute no máximo **2 ciclos completos** por turno/sessão para não estourar a janela de contexto.
   - Ao finalizar, rode `npm run check` (sequencialmente) e entregue o resumo do antes/depois.
