---
name: refatorar-clean-code
description: Audita arquivos grandes do projeto, fatia responsabilidades conforme o AGENTS.md e cria testes Vitest para os novos módulos extraídos.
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
   - Extraia as responsabilidades para módulos menores e coesos:
     - Interfaces/Tipos -> `src/types/`
     - Chamadas externas (Firebase, Gemini, fetch, storage) -> `src/services/`
     - Regras de estado e efeitos -> `src/hooks/`
     - Funções puras (cálculos, formatações) -> `src/utils/`
     - Blocos visuais repetitivos ou sub-seções da tela -> subcomponentes em `src/components/`

3. **Cobertura de Testes Automatizados (Vitest):**
   - Para cada novo arquivo criado em `src/utils/`, `src/services/` ou `src/hooks/`, crie imediatamente um arquivo de teste correspondente (`NomeDoArquivo.test.ts` ou `.test.tsx`) usando **Vitest** e **React Testing Library** (`renderHook` para hooks).
   - Faça mock de chamadas externas (Firebase, Gemini) nos testes.

4. **Validação Contínua:**
   - Após refatorar um arquivo e criar os testes dos novos módulos, rode `npm run build` (para validar tipos TypeScript) e `npm run test:run` (para validar o Vitest).
   - Se algum teste existente ou novo falhar, corrija antes de avançar.

5. **Loop até Conformidade Total:**
   - Rode a contagem de linhas novamente (`find src ... | xargs wc -l | sort -nr`).
   - Repita os passos 2 a 4 para o próximo arquivo fora do padrão até que **nenhum arquivo** ultrapasse o limite de linhas nem viole o `AGENTS.md`.
   - Ao final, atualize o `README.md` se a estrutura de pastas ou arquivos principais tiver mudado.
