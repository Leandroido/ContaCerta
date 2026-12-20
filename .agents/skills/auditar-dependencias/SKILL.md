---
name: auditar-dependencias
description: Audita e corrige automaticamente conflitos de peer dependencies e incompatibilidades de versão no package.json e package-lock.json (incluindo major versions de devDependencies), validando ao final com npm run check, testes e build.
---

# Auditoria e Correção Automática de Dependências

## Objetivo
Diagnosticar conflitos de versão, avisos de `peerDependencies` (`ERESOLVE` / `npm warn`) e incompatibilidades no projeto, **corrigindo automaticamente** o que for seguro e validando o projeto ao final.

## Quando executar
- Quando o usuário pedir para verificar, corrigir ou atualizar pacotes do `package.json`.
- Quando aparecerem erros ou warnings de `peer dependency` ao rodar `npm install`.
- Após importar ou gerar código que adicionou novas dependências.

## Fluxo de Execução

### 1. Diagnóstico Inicial
1. Leia o `package.json` completo e verifique se o `package-lock.json` existe.
2. Execute no terminal para mapear os conflitos atuais:
   ```bash
   node -v && npm -v
   npm ls --all 2>&1 | grep -E "ELSPROBLEMS|invalid|peer dep|UNMET" || true
   npm outdated || true
   ```
   *(Se `node_modules` ainda não existir, rode `npm install --dry-run` para capturar os erros de resolução antes de instalar).*

### 2. Classificação e Correção Automática
Classifique cada conflito ou incompatibilidade encontrada em dois níveis:

* **Nível A — Correção Automática (Executar sem pedir permissão):**
  - Atualizações de **patch** e **minor** (`^` ou `~`) em qualquer pacote que resolvam conflitos de `peerDependencies`.
  - Atualizações de **major version em `devDependencies`** (ex.: `vitest`, `@testing-library/*`, `eslint`, `@types/*`, plugins do Vite/TypeScript) quando necessárias para compatibilidade com a stack.
  - Remoção de pacotes duplicados ou obsoletos sem uso no código-fonte.
  - **Ação:** Instale as versões compatíveis explicitamente com `npm install <pacote>@<versao-compativel>` (ou `-D` para `devDependencies`) para regenerar o `package-lock.json` limpo.

* **Nível B — Major Version em `dependencies` de Produção (Pausar e Confirmar):**
  - Se resolver o conflito exigir subir a **major version** de um framework ou SDK de produção (ex.: `react`, `react-dom`, `firebase`, `react-router-dom`, `tailwindcss`), **não aplique** ainda. Liste os impactos no código e peça confirmação ao usuário.

### 3. Validação Obrigatória Pós-Correção
Após aplicar as correções automáticas do Nível A:
1. Rode `npm ls --all 2>&1 | grep -E "ELSPROBLEMS|invalid|peer dep|UNMET" || true` para confirmar que a árvore ficou limpa.
2. Execute os scripts de validação disponíveis no `package.json` (nessa ordem, conforme existirem):
   - `npm run check` (ou `npx tsc --noEmit`)
   - `npm run lint`
   - `npm test -- --run` (ou `npm run test:run`)
   - `npm run build`
3. **Rollback automático:** Se alguma atualização automática (especialmente *major* de `devDependencies`) quebrar tipagem, configuração ou testes, reverta aquele pacote específico para a versão estável anterior, atualize o `package-lock.json` e reporte o motivo.

## Regras de Segurança
- **NUNCA** use `npm install --force` ou `npm install --legacy-peer-deps` para mascarar erros.
- **Sempre** mantenha o `package-lock.json` sincronizado e atualizado após as instalações.

## Formato de Saída Esperado

### 1. Correções Aplicadas Automaticamente

| Pacote | De | Para | Motivo da Correção |
| :--- | :--- | :--- | :--- |
| *ex: vitest* | *2.1.8* | *3.0.5* | *Compatibilidade de peer dependency com vite@6* |

*(Caso nenhum ajuste automático tenha sido necessário, informe que a árvore já estava íntegra).*

### 2. Resultado da Validação
- **Árvore `npm ls`:** (Limpa / Restam warnings)
- **Validação (`npm run check` / testes / `build`):** (Status de cada script executado)

### 3. Pendências de Major Version em Produção (Se houver)
- Liste apenas conflitos que exijam atualização de *major version* em `dependencies` de runtime e pergunte se o usuário autoriza aplicá-los.
