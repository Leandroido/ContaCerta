---
name: auditar-dependencias
description: Audita e corrige automaticamente conflitos de peer dependencies e incompatibilidades de versão no package.json e package-lock.json (incluindo major versions de devDependencies), validando ao final com npm run check, testes e build.
---

# Auditoria e Correção Automática de Dependências

## Objetivo
Diagnosticar conflitos de versão, avisos de `peerDependencies` (`ERESOLVE` / `npm warn`) e incompatibilidades no projeto **ContaCerta**, **corrigindo automaticamente** o que for seguro e validando o projeto ao final.

## Quando executar
- Quando o usuário pedir para verificar, corrigir ou atualizar pacotes do `package.json`.
- Quando aparecerem erros ou warnings de `peer dependency` ao instalar dependências.
- Após importar ou gerar código que adicionou novas dependências.

## Fluxo de Execução

### 1. Diagnóstico Inicial
1. Leia o `package.json` completo e verifique a sincronia com o `package-lock.json` **apenas por comando** (`npm ls` / `npm ci --dry-run`), **nunca lendo o conteúdo do `package-lock.json`**.
2. Execute no terminal para mapear os conflitos e o estado base (baseline) antes de alterar pacotes:
   ```bash
   node -v && npm -v
   npm ls --all 2>&1 | grep -E "ELSPROBLEMS|invalid|peer dep|UNMET" || true
   npm outdated || true
   npm run lint