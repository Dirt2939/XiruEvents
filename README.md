# Xiru Events

Sistema acadêmico para organizar eventos e dividir despesas entre participantes. O Xiru Events centraliza pessoas, compras, grupos de consumo, itens a levar, pagamentos simulados, ajustes financeiros, fechamento e comprovante em PDF.

Aplicação publicada: [xiru-events.vercel.app](https://xiru-events.vercel.app).

Apresentação publicada: [xiru-events.canva](https://canva.link/2dfewdnz8c9ijga)

## Stack

- HTML, CSS e JavaScript com módulos ES.
- Node.js para servir a aplicação e executar scripts locais.
- Supabase Auth e Supabase/Postgres.

## Funcionalidades

- Criação e acompanhamento de eventos ativos e encerrados.
- Cadastro de participantes e alteração de status de presença.
- Grupos de consumo como atalhos para dividir compras por perfil ou seleção manual.
- Registro de compras com divisão igual, por grupo ou manual.
- Itens a levar com responsável, status e valor de contribuição.
- Abatimento por item entregue: reduz somente a dívida do responsável, limitado ao valor devido e sem gerar valor a receber.
- Juros e desperdício aplicados ao total devido.
- Pagamentos simulados entre participantes.
- Painéis de dashboard e financeiro com indicadores, prioridades e tabelas com rolagem interna.
- Fechamento financeiro por participante e geração de comprovante em PDF com prévia antes do download.
- Eventos encerrados ficam disponíveis apenas para consulta.

## Regras financeiras principais

```txt
Despesas + ajustes financeiros = total devido
Total devido - pagamentos - abatimentos por itens = em aberto
```

O valor de um item entregue não é crédito reembolsável. Ele apenas abate a pendência do participante responsável pelo item.

## Como executar

1. Instale as dependências:

```bash
npm install
```

2. Copie `.env.example` para `.env` e informe as credenciais do Supabase:

```txt
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
DATABASE_URL=
```

`SUPABASE_SERVICE_ROLE_KEY` e `DATABASE_URL` são necessários apenas para os scripts administrativos locais.

3. Aplique as migrations:

```bash
npm run db:migrate
```

4. Inicie a aplicação:

```bash
npm start
```

5. Abra [http://localhost:3000](http://localhost:3000).

Sem Supabase configurado, a aplicação abre apenas em modo de prévia visual, sem persistência.

## Publicação

A versão pública é hospedada em [xiru-events.vercel.app](https://xiru-events.vercel.app). Na Vercel, configure apenas `SUPABASE_URL` e `SUPABASE_ANON_KEY` para produção. As variáveis `SUPABASE_SERVICE_ROLE_KEY` e `DATABASE_URL` são exclusivas dos scripts administrativos locais e não devem ser publicadas.

## Dados demo

Para criar e enriquecer a conta demo:

```bash
npm run seed
npm run demo:catalog
npm run demo:enrich
```

O enriquecimento adiciona participantes, compras, grupos, ajustes, itens entregues com abatimentos reais, pagamentos parciais e eventos totalmente quitados para demonstrar todos os estados do financeiro.

```txt
Usuário: xiruevents.demo@gmail.com
Senha: XiruDemo@2026
```

## Scripts

| Comando | Finalidade |
| --- | --- |
| `npm start` | Inicia o servidor local. |
| `npm test` | Executa os testes das regras de negócio. |
| `npm run db:migrate` | Aplica migrations no banco configurado. |
| `npm run db:validate` | Valida a estrutura do banco. |
| `npm run db:verify:fresh` | Verifica a recriação do schema por migrations. |
| `npm run seed` | Cria ou atualiza a conta demo e eventos históricos. |
| `npm run demo:catalog` | Remove duplicatas conhecidas e garante o catálogo ativo demo. |
| `npm run demo:enrich` | Enriquece eventos ativos com cenários financeiros de demonstração. |

## Fonte da verdade e documentação

A ordem oficial de referência do modelo é:

1. Requisitos em `docs/solicitacao-cliente.txt` e `docs/requisitos-*.txt`;
2. Migrations em `supabase/migrations/`;
3. Schema consolidado em `docs/schema.sql`;
4. DER em `docs/DER.md` e `docs/DER.dbml`;
5. Repositories, regras de domínio e interface.

Consulte também [docs/fonte-da-verdade.md](docs/fonte-da-verdade.md) para as decisões de reconciliação do modelo.

## Estrutura

```txt
src/
  app/                 inicialização, sessão, layout e rotas
  shared/              estilos, utilitários, configuração e componentes comuns
  modules/             domínios do produto
  modules/*/domain/    regras puras de negócio
  modules/*/application/
                       casos de uso e agregação de dados
  modules/*/infrastructure/
                       acesso ao Supabase
  modules/*/ui/        telas e componentes de interface
scripts/               migrations, seed e enriquecimento dos dados demo
docs/                  requisitos, DER, schema e decisões do modelo
```
