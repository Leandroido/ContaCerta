---
name: cobrir-testes
description: Executa análise de cobertura do Vitest de forma iterativa, cria testes pragmáticos para as linhas críticas descobertas e valida com npm run check até atingir as metas do projeto.
---

# Objetivo
Aumentar a cobertura de testes automatizados nas camadas de negócio e fluxos críticos do **ContaCerta** de forma iterativa e pragmática, respeitando rigorosamente o `AGENTS.md`.

# Metas Pragmáticas de Cobertura (Critério de Parada)
- **`src/utils/`**: mínimo de **90%** de linhas/branches (regras puras, centavos, FIFO, validações).
- **`src/hooks/` e `src/services/`**: mínimo de **75%** de linhas/branches (estado, persistência `usePersistOnHide` e tratamento de erro com mocks).
- **`src/components/` e `src/pages/`**: mínimo de **60%** nos componentes com formulários ou lógica condicional (ignorar componentes puramente estáticos/visuais).

# Passo a Passo Iterativo (Loop Controlado)
1. **Medição Inicial:**
   - Execute `npm run test:coverage` no terminal.
   - Analise a tabela de saída e liste apenas os arquivos que estão abaixo das metas definidas acima, ordenados pela maior criticidade (`utils` -> `hooks` -> `services` -> `components` com lógica).
   - Se todos os arquivos relevantes já atingiram as metas, informe o resumo final e encerre o ciclo.
2. **Seleção do Alvo (1 ou 2 arquivos por ciclo):**
   - Escolha os **2 arquivos mais críticos** da lista abaixo da meta.
   - Leia o código-fonte desses arquivos e inspecione os números das linhas descobertas (`Uncovered Line #s`) no relatório.
3. **Criação de Testes Pragmáticos (Sem Paranoia):**
   - Crie ou atualize os testes (`NomeDoArquivo.test.ts` ou `.test.tsx`) usando **Vitest**, **React Testing Library** e **user-event**.
   - Foque exclusivamente em comportamentos reais: cálculos limítrofes, ramos condicionais (`if/else`), falhas de API/Firebase (mockadas com `vi.mock`) e submissão de formulários.
   - **Proibido:** Não crie testes para atingir 100% artificialmente testando CSS, textos estáticos ou detalhes internos de implementação.
4. **Validação da Iteração:**
   - Execute `npm run test:coverage` para conferir se a cobertura dos arquivos-alvo atingiu a meta.
   - Se algum teste falhar, corrija antes de continuar.
5. **Recursão com Trava de Segurança:**
   - Repita os passos 1 a 4 para o próximo par de arquivos abaixo da meta.
   - **Trava de segurança:** Execute no máximo **4 ciclos completos** por sessão (ou pare imediatamente se a janela de contexto ficar muito grande), rode `npm run check` para garantir que todo o projeto está íntegro e apresente o antes/depois da cobertura.
