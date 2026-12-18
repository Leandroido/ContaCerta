// .agents/skills/refatorar-clean-code/SKILL.md
---
name: refatorar-clean-code
description: Audita arquivos grandes do projeto ContaCerta, fatia responsabilidades conforme o AGENTS.md, cria testes Vitest para os novos módulos e valida com npm run check.
---

# Objetivo
Eliminar arquivos monolíticos, dividindo responsabilidades (UI, hooks, services, utils, types) conforme as regras do `AGENTS.md`, criando testes automatizados para a nova lógica extraída e mantendo o sistema 100% funcional.

# Limites Estritos de Tamanho
- Componentes e Páginas (`src/components/`, `src/pages/`): **máximo de 150 linhas**.
- Hooks (`src/hooks/`): **máximo de 120 linhas**.
- Services e Utils (`src/services/`, `src/utils/`): **máximo de 100 linhas** por arquivo.

# Passo a Passo Obrigatório

1. **Auditoria Inicial (Economia de Contexto):**
   - Rode no terminal o comando `find src -type f \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" | xargs wc -l | sort -nr` para listar os arquivos do maior para o menor.
   - Identifique todos os arquivos que ultrapassam os limites acima ou misturam JSX, estado e chamadas externas.

2. **Plano de Fatiamento (1 arquivo por vez):**
   - Comece pelo **maior arquivo** da lista.
   - Leia o `AGENTS.md` e o arquivo alvo.
   - Extraia as responsabilidades para módulos menores e coesos (respeitando Tailwind CSS, centavos `*Cents`, `usePersistOnHide` e JSDoc em português):
     - Interfaces/Tipos -> `src/types/`
     - Chamadas externas (Firebase, Gmail, Gemini, storage) -> `src/services/`
     - Regras de estado e efeitos -> `src/hooks/`
     - Funções puras (cálculos, formatações) -> `src/utils/`
     - Blocos visuais repetitivos ou sub-seções da tela -> subcomponentes em `src/components/`

3. **Cobertura de Testes Automatizados (Vitest):**
   - Para cada novo arquivo criado em `src/utils/`, `src/services/` ou `src/hooks/`, crie imediatamente um arquivo de teste correspondente (`NomeDoArquivo.test.ts` ou `.test.tsx`) usando **Vitest** e **React Testing Library** (`renderHook` para hooks).
   - Faça mock de chamadas externas (Firebase, Gmail, Gemini) nos testes.

4. **Validação Contínua Completa:**
   - Após refatorar um arquivo e criar os testes dos novos módulos, rode `npm run check` (que executa `lint`, `lint:rules`, `test:run`, `check:secrets` e `build`).
   - Se qualquer etapa do `npm run check` falhar, corrija o problema antes de avançar para o próximo arquivo.

5. **Loop até Conformidade Total:**
   - Rode a contagem de linhas novamente (`find src -type f \( -name "*.ts" -o -name "*.tsx" \) ! -name "*.test.*" | xargs wc -l | sort -nr`).
   - Repita os passos 2 a 4 para o próximo arquivo fora do padrão até que **nenhum arquivo** ultrapasse o limite de linhas nem viole o `AGENTS.md`.
   - Ao final, atualize o `README.md` se a estrutura de pastas ou arquivos principais tiver mudado.
