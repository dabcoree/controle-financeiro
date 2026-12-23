# Alterações

## Dezembro de 2026: aplicativo novo no endereço oficial

- **Troca:** a nova versão passa a abrir no endereço principal, com os mesmos dados e o mesmo acesso. O endereço de teste, `novo/`, leva para ela.
- **Versão anterior:** saiu do ar. O código continua no histórico, até o commit `7640483`.
- **Início:** o gráfico do saldo fica num quadro próprio, separado da cor do menu, com título, legenda, escala de valores e os nomes dos maiores movimentos.

## Dezembro de 2026: aplicativo novo, fase de teste

- **Endereço separado:** a nova versão fica em `novo/` e usa os mesmos dados. O aplicativo atual não mudou.
- **Tecnologia:** React e TypeScript, com valores calculados em centavos inteiros. O que está em `novo/` é a versão compilada.
- **Banco, só acréscimos:** tabela `historico`, que registra cada inclusão, alteração e exclusão; função `gravar_lote`, que grava tudo ou nada; função `conferencia`, que calcula saldos, meses e faturas no servidor; regras que recusam lançamento sem valor positivo ou com tipo, situação ou mês inválido.
- **Assistente:** responde saldo, contas a pagar, cartão, entradas, maiores gastos e fim das parcelas; cria lançamentos que se repetem todo mês; usa a categoria mais parecida; e pergunta qual quando há nomes iguais. Só grava depois da confirmação.

## Dezembro de 2026: correções de base

- **Valores:** `1.250` passa a valer mil duzentos e cinquenta. Um valor ambíguo, como `1.25.000`, é recusado.
- **Restaurar backup:** baixa antes uma cópia dos dados atuais, grava o arquivo e só depois remove o que não está nele. Uma queda de conexão no meio não apaga os dados.
- **Cartões:** novo botão "Pagar fatura". O pagamento tira o dinheiro da conta, libera o limite e não vira uma segunda despesa. Excluir o pagamento reabre a fatura.
- **Compra no cartão:** fica pendente até a fatura ser paga.
- **Receitas e Despesas:** os filtros voltam a mudar a lista.
- **Salvar:** clicar duas vezes ou tentar de novo depois de uma queda não duplica o registro. Sem internet, o app avisa e mantém o formulário aberto.
- **Transferências:** com data futura, aparecem como "Agendada" e só mudam o saldo no dia.
- **Metas:** podem ser salvas sem prazo.
- **Recuperação de senha:** o link fica na tela de nova senha até ela ser salva.
- **Tema:** trocar o tema redesenha os gráficos.
- **Abertura:** mostra "Carregando" e busca todos os dados ao mesmo tempo. Sem conexão, o app explica, mantém a pessoa conectada e deixa tentar de novo.
- **Link de senha vencido:** a tela de login explica o que aconteceu e como pedir outro.
- **Parcelas:** a última parcela sai com centavos exatos.
- **Mais de 1.000 registros:** a leitura e o backup passam a trazer todos.

As correções de base não mudaram a estrutura do banco.
