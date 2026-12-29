---
name: refatorar-clean-code
description: Audita arquivos grandes do projeto ContaCerta em lotes de até 10 arquivos (1 arquivo por vez), fatia responsabilidades conforme o AGENTS.md, cria testes unitários apenas para utils/services extraídos e valida em sequência.
---

# Objetivo
Eliminar arquivos monolíticos, dividindo responsabilidades (UI, hooks, services, utils, types) conforme as regras do `AGENTS.md`, mantendo a pirâmide enxuta de testes e o sistema 100% funcional.

# Limites Estritos de Tamanho (`wc -l` incluindo JSDoc)
- Componentes e Páginas (`src/components/`, `src/pages/`): **máximo de 150 linhas**.
- Hooks (`src/hooks/`): **máximo de 120 linhas**.
- Services e Utils (`src/services/`, `src/utils/`): **máximo de 100 linhas** por arquivo.
- **Isentos de teto:** `src/types/`, `src/test/` e arquivos `*.test.*`.
- **Lotes controlados (trava de parada):** Modifique no máximo **10 arquivos por lote** (incluindo os arquivos de teste criados/atualizados no lote), **escrevendo 1 arquivo por vez**, e execute apenas **1 lote por turno/resposta**. Ao concluir o lote, **pare** e entregue um prompt pronto para o usuário continuar o próximo lote.

# Passo a Passo Obrigatório

1. **Auditoria Inicial (Economia de Contexto):**
   - Rode no terminal o comando `find src -type f \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" | xargs wc -l | sort -nr` para listar os arquivos do maior para o menor.
   - Identifique todos os arquivos que ultrapassam os limites acima ou misturam JSX, estado e chamadas externas.

2. **Plano de Fatiamento (Lotes de até 10 arquivos, 1 arquivo por vez):**
   - Selecione um módulo/camada coesa ou arquivo-alvo (priorizando os mais recentes ou extensos).
   - **Leitura prévia obrigatória:** Leia na íntegra o `AGENTS.md`, os arquivos-alvo, os tipos usados em `src/types/` e os testes relacionados antes de criar ou editar qualquer arquivo (planejando as linhas para já ficar dentro do teto na primeira escrita).
   - Extraia as responsabilidades para módulos menores e coesos (respeitando Tailwind CSS, centavos `*Cents`, `usePersistOnHide`/`visibilitychange`, multi-workspace e JSDoc em português):
     - Interfaces/Tipos -> `src/types/`
     - Chamadas externas (Firebase Auth/Firestore, Gmail API, Gemini API, storage) -> `src/services/`
     - Regras de estado e efeitos -> `src/hooks/`
     - Funções puras (cálculos, FIFO, conversões, formatações, mappers) -> `src/utils/`
     - Blocos visuais repetitivos ou sub-seções da tela -> subcomponentes em `src/components/`

3. **Cobertura de Testes Enxuta (Sem Pulverização):**
   - **Para `src/utils/` e `src/services/` extraídos:** Crie ou atualize seu arquivo de teste unitário correspondente (`NomeDoArquivo.test.ts` em Node puro, sem `jsdom`), mockando apenas chamadas externas (`Firebase`, `Gmail API`, `Gemini API`, etc.).
   - **Para `src/components/` e `src/hooks/` de tela extraídos:** **NÃO crie** novos arquivos `.test.tsx` isolados para subcomponentes ou hooks visuais. Valide que o teste da página correspondente em `tests/ui/` continua passando sem mockar hooks nem subcomponentes internos.
   - Contabilize qualquer arquivo de teste criado ou ajustado dentro do limite de **10 arquivos** do lote.
   - **Não acione** a skill `cobrir-testes` durante um lote de refatoração nem altere testes de módulos não relacionados ao lote.

4. **Validação Sequencial Completa (Anti-429):**
   - Nunca dispare `build`, `lint` e `vitest` em paralelo; execute em sequência:
     1. `wc -l` nos arquivos alterados/criados
     2. `npm run lint && npm run check:secrets`
     3. `npx vitest run` nos testes afetados (existentes e novos do lote)
     4. Build de produção (`npm run build` / `compile_applet`)
   - Se qualquer etapa falhar, corrija antes de finalizar o lote.

5. **Continuidade por Lotes (Parada Obrigatória):**
   - Rode a contagem de linhas novamente (`find src -type f \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" | xargs wc -l | sort -nr`).
   - Se ainda houver arquivos acima do limite, entregue a contagem de linhas do lote, o resumo do que falta e um prompt pronto para o próximo lote (seguindo as mesmas regras de leitura prévia, 1 arquivo por vez e verificação sequencial) e **aguarde o próximo comando** (não execute múltiplos lotes em sequência sem solicitação explícita).
   - `README.md` e `MAPA_TECNICO.md` só devem ser atualizados no mesmo lote se houver mudança estrutural relevante e couberem nos 10 arquivos; caso contrário, deixe-os para um lote próprio de documentação.
