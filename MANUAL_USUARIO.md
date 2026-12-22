# Manual do Usuário — ContaCerta

Guia prático para o uso diário do aplicativo pelos dois operadores da equipe, no computador ou no celular.

---

## 1. Acesso ao Sistema e Escolha da Empresa

1. Na tela inicial, toque em **Entrar com Google** e escolha a sua conta Google autorizada.
2. Se você ainda não fizer parte da empresa, aparecerá uma tela de convite:
   - Se houver um convite pendente para o seu e-mail, clique em **Aceitar Acesso** (ou **Recusar**).
   - Se ainda não houver convite, peça ao administrador para enviar o acesso pela tela de **Equipe e Acesso**.
3. Caso trabalhe com mais de uma empresa, você pode alternar entre elas em **Configurações**.

---

## 2. Visão Geral (Início)

É a tela principal de acompanhamento rápido das cobranças.

- **Indicadores do topo:** mostram o **Total a Receber** e o **Valor em Atraso** de toda a empresa.
- **Busca e filtros rápidos:** digite nome, telefone ou documento do cliente, ou alterne entre:
  - **Com saldo em aberto:** todos os clientes que ainda têm valores a pagar.
  - **Em atraso:** apenas clientes com parcelas vencidas.
  - **Todos:** lista completa da carteira.
- **Ações na linha do cliente:** lançar **Nova Venda**, **Abater / Quitar** (registrar pagamento), abrir o **Relatório** individual ou enviar cobrança pelo **WhatsApp**.
- **Base vazia:** se a empresa acabou de ser criada, é possível clicar em **Carregar Dados de Exemplo** para testar o sistema ou ir direto para **Cadastrar Produtos**.

> **O que o sistema faz sozinho:** soma todas as vendas abertas, desconta os pagamentos já recebidos e aplica a regra **FIFO (mais antigo primeiro)** — ou seja, cada pagamento abate primeiro as vendas com vencimento mais antigo, recalculando automaticamente o valor em atraso e a próxima data de vencimento de cada cliente.

---

## 3. Vendas e Recebimentos

Acessada pelo menu **Vendas** (ou pelos botões rápidos de **Nova Venda** e **Abater / Quitar**).

### Lançar uma venda
1. Clique em **Nova Venda**.
2. Busque e selecione o cliente (ou clique para cadastrar um cliente novo ali mesmo, sem sair da tela).
3. Escolha os produtos, informe a quantidade e ajuste o preço unitário se necessário (também é possível cadastrar um produto rápido dentro da própria venda).
4. Escolha a modalidade:
   - **A prazo:** informe a data da venda e o vencimento para cobrança futura.
   - **À vista:** selecione a forma de pagamento (Pix, dinheiro, cartão, etc.).
5. Opcionalmente, aplique desconto (em R$ ou %) e adicione observações.
6. Salve com **Registrar Venda** ou use a opção de **lançamento consecutivo** para registrar outra venda para o mesmo cliente em sequência.

> **O que o sistema faz sozinho:**
> - Nas vendas **à vista**, o sistema registra a venda e já lança o recebimento correspondente automaticamente, sem deixar saldo devedor.
> - O custo de cada item é **congelado no momento da venda**. Se o preço dos ingredientes subir no futuro, o lucro das vendas antigas permanece fiel ao dia em que foram feitas.

### Registrar pagamento (Abater / Quitar)
1. Clique em **Abater / Quitar** (na Visão Geral, Clientes, Vendas ou Relatório).
2. Selecione o cliente, informe o valor recebido, a data e a forma de pagamento.
3. Confirme o lançamento. O saldo do cliente é atualizado em tempo real para toda a equipe.

### Consultar, filtrar e cancelar
- Alterne entre as abas **Vendas**, **Itens Vendidos** e **Pagamentos**.
- Filtre por cliente específico, busca textual ou intervalo de datas.
- No gráfico superior, alterne períodos pré-definidos ou personalize as datas para acompanhar faturamento, recebimentos e lucro estimado.
- Para corrigir um lançamento (perfil Administrador ou Operador): você pode **Editar**, **Cancelar** (mantém o histórico sem contar na dívida) ou **Excluir** a venda, além de **Estornar** pagamentos lançados por engano.

> **Histórico antigo:** para manter o aplicativo leve, o sistema carrega primeiro os registros mais recentes. Quando houver registros mais antigos no banco, aparece um aviso amarelo no topo com o botão **Carregar registros antigos**.

---

## 4. Produtos, Receitas, Kits e Ingredientes

Acessada pelo menu **Produtos**, dividida em duas abas: **Produtos** e **Ingredientes**.

### Aba Ingredientes (Insumos e Compras)
1. **Cadastrar Ingrediente:** informe nome, unidade de medida (ex.: g, kg, ml, l, un), quantidade da embalagem, preço pago e observações.
2. **Registrar Compra:** permite lançar várias compras de ingredientes de uma só vez, atualizando os preços vigentes e salvando automaticamente no histórico.
3. **Histórico de Preços:** clique no histórico de um ingrediente para acompanhar a evolução de preço ao longo do tempo e consultar em quantas receitas ele é utilizado.

### Aba Produtos (Produtos simples, Receitas e Kits)
1. **Cadastrar Produto:** informe nome, código (SKU), categoria, unidade, preço de venda e se deve aparecer na tela de vendas.
   - **Custo automático por receita (ficha técnica):** adicione os ingredientes, informe as quantidades usadas e o rendimento da receita.
   - **Custo manual:** caso não use receita, informe o custo unitário diretamente.
2. **Cadastrar Kit:** agrupe outros produtos já cadastrados (e ingredientes extras de embalagem, se houver), escolhendo calcular o custo pela **soma** ou pela **média** dos itens.
3. **Ativar, ocultar das vendas ou duplicar:** cada cartão permite duplicar um produto parecido, ativar/inativar ou ocultá-lo da lista de **Nova Venda** sem apagá-lo.

> **O que o sistema faz sozinho:**
> - Converte automaticamente unidades compatíveis (como `kg` para `g`, `l` para `ml` ou unidades personalizadas configuradas pela empresa, como `1 cx = 12 un`).
> - Sempre que você atualiza o preço de um ingrediente ou registra uma nova compra, o sistema **recalcula automaticamente o custo** de todas as receitas e de todos os kits que dependem daquele insumo.

---

## 5. Clientes

Acessada pelo menu **Clientes**.

1. Clique em **Novo Cliente** para preencher nome, telefone, documento (CPF/CNPJ), endereço, observações e **limite de crédito** (opcional; deixe zerado para não limitar).
2. Use a busca e as abas de filtro (**Todos**, **Com saldo**, **Em atraso**, **Quitados**) para localizar rapidamente qualquer cliente.
3. Em cada cliente, você pode **Editar**, iniciar **Nova Venda**, registrar pagamento (**Abater / Quitar**), abrir o **Relatório**, cobrar pelo **WhatsApp** ou **Excluir** (quando permitido).

---

## 6. Relatório de Saldo Devedor Individual

Acessada pelo menu **Relatório Devedor** ou pelo botão de extrato de um cliente.

1. Escolha o cliente na lista do topo (exibe os clientes com saldo pendente).
2. Confira o cabeçalho com logotipo e chave Pix da empresa, dados do cliente, saldo devedor total e a lista de vendas em aberto com seus itens.
3. Escolha como cobrar ou exportar:
   - **Abater / Quitar:** lança um pagamento diretamente a partir do extrato.
   - **Compartilhar WhatsApp:** gera o resumo da cobrança com imagem ou texto pronto (incluindo a chave Pix, se configurada) e registra automaticamente a data do contato de cobrança no cadastro do cliente.
   - **Copiar Resumo:** copia o texto formatado para colar em qualquer conversa.
   - **Exportar CSV:** baixa uma planilha com as vendas e itens do cliente.
   - **Imprimir:** abre a visualização limpa de impressão (ou salvamento em PDF).

---

## 7. Equipe e Acesso Compartilhado

Acessada pelo menu **Equipe e Acesso**.

- **Perfis de acesso na empresa:**
  - **Administrador:** acesso total (vendas, cadastros, configurações, backup e gestão da equipe).
  - **Operador:** pode cadastrar clientes/produtos e lançar vendas e pagamentos, sem alterar configurações da empresa ou equipe.
  - **Visualizador:** acesso somente leitura para consultas e relatórios.
- **Convidar a segunda pessoa (ou outros membros):**
  1. Informe o e-mail Google da pessoa e selecione o perfil (**Operador** ou **Visualizador**).
  2. Após criar o convite, envie o aviso diretamente pelo **Gmail** (autorizando o envio na janela do Google) ou clique em **Copiar** para mandar o texto e o link de acesso pelo WhatsApp.
  3. Administradores também podem alterar o perfil ou remover membros na lista da equipe.

---

## 8. Configurações e Backup

Acessada pelo menu **Configurações** (ações de alteração restritas ao perfil Administrador).

- **Dados da Empresa e Logotipo:** crie ou selecione empresas, edite o nome, cadastre a **chave Pix** (exibida nos extratos e cobranças) e envie o logotipo da empresa.
- **Cadastros Auxiliares:** gerencie **Categorias**, **Unidades Personalizadas** (com fator de equivalência, por exemplo `1 dz = 12 un`) e **Formas de Pagamento** (ou importe os padrões prontos com um clique).
- **Backup e Restauração:**
  - **Exportar CSV**, **Exportar JSON** ou **Exportar SQL:** gera uma cópia de segurança completa de cadastros, receitas, kits, clientes, vendas e recebimentos.
  - **Importar Backup:** permite restaurar ou importar dados a partir de um arquivo CSV, JSON ou SQL gerado pelo próprio sistema, exibindo um resumo antes de gravar.
  - **Atualizar histórico completo:** força uma recarga completa caso precise conferir todos os registros em tela.
- **Registro de Erros (Diagnóstico):** permite copiar ou limpar registros técnicos caso precise relatar alguma instabilidade.

---

## 9. Boas Práticas no Celular (PWA)

- **Instale como aplicativo:** no navegador do celular (Chrome no Android ou Safari no iOS), use **Adicionar à tela inicial** / **Instalar aplicativo** para abrir o ContaCerta em tela cheia e com carregamento mais rápido.
- **Trocar de tela ou responder mensagens sem perder o rascunho:** sempre que você minimiza o app, alterna para o WhatsApp ou muda de aba no celular, o sistema salva automaticamente os campos preenchidos dos formulários abertos (nova venda, pagamento, cadastro de cliente, produto, kit, compra de insumos, filtros e configurações). Ao voltar para o app, mesmo que o celular tenha recarregado a página em segundo plano, seus dados continuam lá.
- **Atenção à internet:** as alterações são sincronizadas na nuvem em tempo real. Se aparecer o aviso de conexão offline no topo, aguarde a internet voltar antes de fechar o aplicativo para garantir que o último lançamento foi confirmado.
- **Atualizações do app:** quando uma nova versão ficar disponível, aparecerá um aviso discreto para atualizar sem interromper o que você estiver digitando — confirme apenas após concluir o lançamento atual.
