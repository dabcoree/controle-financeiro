# Finance Control

Aplicação web de finanças pessoais para registrar movimentações, planejar despesas e acompanhar metas e relatórios em um só lugar.

[Ver a aplicação publicada](https://dabcoree.github.io/controle-financeiro/)

## Funcionalidades

- Lançamentos avulsos, repetidos e parcelados, em lista ou calendário.
- Contas, cartões, faturas, categorias, limites, metas e investimentos.
- Início com o saldo dia a dia, análises, relatórios e planilha.
- Assistente gratuito, por regras, que responde perguntas e prepara mudanças para a pessoa confirmar.
- Cópia de segurança, histórico de alterações e seis cores, no claro e no escuro.

## Como o projeto foi construído

A interface usa React e TypeScript, com valores calculados em centavos inteiros. Este repositório guarda a versão compilada que está no ar. O [Supabase](supabase/) fornece autenticação e persistência, com políticas de acesso por usuário no banco.

| Arquivo ou pasta | Responsabilidade |
| --- | --- |
| [`index.html`](index.html) e [`assets/`](assets/) | Aplicativo compilado |
| [`supabase/`](supabase/) | Esquema, migrações e função administrativa |
| [`novo/`](novo/) | Leva o antigo endereço de teste para o oficial |
| [`licencas.txt`](licencas.txt) | Licenças das bibliotecas e da fonte |

Antes de cada publicação, testes de cálculo e de tela rodam com dados fictícios e um banco simulado.

As mudanças de cada versão estão em [`CHANGELOG.md`](CHANGELOG.md).

A versão publicada abre na tela de acesso. Para uma instalação independente, use um projeto Supabase próprio e revise o esquema, as políticas de acesso e a configuração de autenticação antes de conectar a interface.

Desenvolvido por [David Barreto](https://github.com/dabcoree).
