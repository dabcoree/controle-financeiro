# Finance Control

Aplicação web de finanças pessoais para registrar movimentações, planejar despesas e acompanhar metas e relatórios em um só lugar.

[Ver a aplicação publicada](https://dabcoree.github.io/controle-financeiro/)

## Funcionalidades

- Lançamentos, categorias, contas e cartões.
- Planejamento de despesas, calendário e metas financeiras.
- Painel com gráficos, relatórios e acompanhamento de investimentos.
- Exportação de backup para guardar uma cópia dos dados.

## Como o projeto foi construído

A interface usa HTML, CSS e JavaScript. Os módulos em [`js/`](js/) organizam as funcionalidades e usam Chart.js para os gráficos. O [Supabase](supabase/) fornece autenticação e persistência, com políticas de acesso por usuário no banco.

| Arquivo ou pasta | Responsabilidade |
| --- | --- |
| [`index.html`](index.html) | Estrutura da aplicação e carregamento dos módulos |
| [`css/`](css/) | Estilos da interface |
| [`js/app.js`](js/app.js) | Inicialização e navegação da aplicação |
| [`js/dashboard.js`](js/dashboard.js) | Visão geral e gráficos |
| [`supabase/`](supabase/) | Esquema, migração e função administrativa |
| [`novo/`](novo/) | Nova versão em teste, já compilada |

## Testes

Os testes usam dados fictícios e um banco simulado. Precisam do Node 22 ou mais novo e do Edge ou Chrome:

```
node --test "testes/*.test.mjs"
```

As mudanças de cada versão estão em [`CHANGELOG.md`](CHANGELOG.md).

A versão publicada abre na tela de acesso. Para uma instalação independente, use um projeto Supabase próprio e revise o esquema, as políticas de acesso e a configuração de autenticação antes de conectar a interface.

Desenvolvido por [David Barreto](https://github.com/dabcoree).
