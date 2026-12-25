# Alterações

## 25 de dezembro de 2026: correções da auditoria

- **Previsão:** usa a média dos gastos avulsos por categoria. Dívida encerrada não volta como gasto, e lançar uma despesa não diminui a previsão daquele mês. Gasto que repete o mesmo valor em vários meses conta como fixo e entra quando estiver lançado.
- **Para onde foi o dinheiro:** tocar em uma categoria abre os lançamentos que formam o valor, e cada um pode ser alterado ou excluído ali.
- **Livre para gastar:** conta a entrada que vence no dia, mesmo antes de ser marcada como recebida. Entrada atrasada não conta.
- **Cartão e patrimônio:** o limite usado é o que falta pagar das faturas, inclusive com pagamento parcial. Pagamento agendado não aumenta o patrimônio antes da data e aparece à parte.
- **Lançamentos com o mesmo nome no mês:** são separados pelo dia ao alterar ou excluir "este e os próximos", no formulário e no Assistente. Pedir ao Assistente "a partir de" um mês muda todos com esse nome, e a confirmação mostra quantos são.
- **Assistente:** entende mais jeitos de pedir. Com conta em aberto de mesmo nome, pergunta ou avisa antes de criar outra. Na dúvida, pergunta em vez de supor.
- **Banco fora do ar:** tem aviso próprio, diferente de falta de internet, e limite de espera.
- **Gravação sem resposta:** o aplicativo relê os dados antes de dizer se gravou. Se não conseguir ler, avisa que ficou em dúvida.
- **Dois aparelhos:** salvar um formulário aberto não desfaz o que mudou no outro.
- **Falha em uma tela:** mostra como recarregar e baixar uma cópia dos dados.
- **Cópia de segurança:** cada item é conferido antes de restaurar, e o aviso diz qual está errado.
- **Histórico:** mudanças com mais de 400 registros também podem ser desfeitas.
- **Acesso retirado:** a pessoa volta à tela de espera na próxima leitura dos dados.
- **Telas:** "Ocultar valores" vale em todas, inclusive na conversa com o Assistente. Lançamentos cabe em telas de 761 a 1100 px, nomes compridos quebram a linha e fechar um formulário preenchido pede confirmação.
- **Cores:** nos temas roxo e azul, as barras de gasto deixam de repetir a cor do menu.
- **Banco de dados:** um limite por categoria em cada mês, e gravações simultâneas nos mesmos registros esperam uma pela outra. O `schema.sql` recusa rodar em um banco já em uso.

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
