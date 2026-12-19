# ContaCerta

## 1. Visão Geral
O ContaCerta gerencia vendas à vista e a prazo, controle de saldo devedor por cliente, receitas de produtos com custo por ingrediente e operação multiempresa em nuvem. Resolve o controle manual de cadernetas de fiado, cálculo de vencimentos em FIFO e apuração de lucro histórico por venda sem planilhas paralelas.

## 2. Como Rodar e Testar

```bash
npm install
npm run dev
npm test
```

Para execução única dos testes em CI (sem modo watch), utilize `npm run test:run`; para relatório de cobertura, `npm run test:coverage`. Para validar tipagem, regras, testes, segredos e build em sequência, utilize `npm run check`.

Variáveis de ambiente esperadas no `.env` (sem incluir chaves reais no repositório; quando omitidas, o Firebase utiliza `firebase-applet-config.json`):
- `APP_URL`
- `GEMINI_API_KEY`
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_DATABASE_ID`

## 3. Arquitetura e Pastas

- `src/components`: Componentes visuais reutilizáveis, modais de formulário, gráficos e seções de interface sem chamadas diretas ao banco.
- `src/pages`: Páginas principais conectadas aos hooks de negócio e responsáveis pela composição visual de cada rota/seção.
- `src/hooks`: Hooks customizados que concentram estado complexo, sincronização em tempo real, filtros e regras de validação da interface.
- `src/services`: Camada de integração externa responsável por Firebase Auth, Firestore (incluindo os módulos especializados em `src/services/ledger/`), envio via Gmail API, exportações e log de erros.
- `src/types`: Contratos, interfaces e tipos TypeScript compartilhados entre camadas para entidades do livro-razão e multiempresa.
- `src/utils`: Funções puras de domínio (cálculo FIFO, conversão de unidades, custos de receitas/kits, analytics, backup/restauração e validadores).

## 4. Fluxo Principal de Dados

- **Interação na tela (`pages` / `components`):** O usuário dispara uma ação (ex.: registrar venda, atualizar ingrediente, importar backup CSV) e o componente delega o evento ao hook da tela.
- **Orquestração e validação (`hooks` + `utils`):** O hook aplica regras de negócio e validadores puros (conversão de unidades, prevenção de ciclos, cálculo de totais em centavos) antes de persistir.
- **Persistência externa (`services`):** O serviço executa leituras/escritas atômicas (`writeBatch`, `runTransaction` ou listeners `onSnapshot`) no Firestore respeitando as `firestore.rules`.
- **Resposta na UI:** Os listeners reativos e estados locais atualizam os resumos financeiros, gráficos e alertas automaticamente após confirmação do servidor.

## 5. Pontos de Atenção

- **Valores em centavos e datas ISO:** Todos os preços, custos e pagamentos são manipulados em centavos inteiros (`*Cents`) para evitar erros de ponto flutuante, e datas seguem `YYYY-MM-DD`.
- **Custo congelado nas vendas:** O custo unitário (`unitCostCents`) é copiado para `saleItems` no momento da venda; alterações posteriores em ingredientes ou receitas não alteram o lucro histórico já registrado.
- **Baixa em FIFO e vendas à vista:** O saldo em atraso em `computeCustomerBalances` quita primeiro as vendas mais antigas por vencimento; vendas à vista criam simultaneamente a venda e o pagamento correspondente.
- **Conversão de unidades e ciclos:** `customUnits` aceita equivalências encadeadas (ex.: `1 cx = 2 dz = 24 un`) e bloqueia referências circulares tanto em unidades quanto em kits de produtos.
- **Paginação sob demanda e alertas (> 500 registros):** Vendas, itens vendidos e pagamentos carregam os registros iniciais primeiro e exibem o alerta de carregamento sob demanda (`TruncatedHistoryBanner`) na Visão Geral, Clientes, Vendas, Relatório e Configurações; coleções de produção (`ingredients`, `recipeItems` e `kitItems`) são assinadas sob demanda ao abrir Produtos ou Configurações.
- **Segurança e regras do Firestore:** `firestore.rules` exige e-mail verificado (`email_verified == true`), valida campos permitidos via `hasOnly` e reconhece como Master tanto a conta raiz quanto administradores cadastrados em `/platformAdmins/{docId}` com ID determinístico derivado do e-mail (restringindo alterações em `platformAdmins` à conta Master raiz).
