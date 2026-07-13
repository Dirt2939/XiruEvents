# Fonte oficial da verdade

O modelo de negócio do Xiru Events segue esta ordem:

1. `solicitacao-cliente.txt` e requisitos funcionais;
2. migrations versionadas em `supabase/migrations/`;
3. `schema.sql`, recriado a partir das migrations;
4. `DER.md`, que representa o mesmo schema;
5. repositories, casos de uso, cálculos e interface.

Nenhum dump isolado do banco ou mockup substitui as migrations. O arquivo `historico/DER-legado.jpeg` preserva o modelo anterior apenas para consulta e não é a referência oficial.

## Decisões oficiais

- A compra é a única fonte de valor de uma despesa.
- Consumir significa participar da divisão de uma compra.
- Todos os participantes entram na divisão por padrão.
- Grupos são atalhos de seleção; a lista final fica congelada na compra.
- A forma de divisão pertence ao evento: por consumo ou igual entre todos.
- Juros e desperdício alteram o valor final devido.
- Um item a levar com valor de contribuição só reduz a dívida do responsável quando está marcado como entregue. O abatimento é limitado ao saldo devedor e nunca cria valor a receber.
- Pagamentos são simulações internas.
- Eventos encerrados são somente para consulta.
- Participantes pertencem diretamente a um evento.
- “Todos” é um grupo virtual e não gera registro no banco.

## Reconciliação desta alteração

- O requisito RF09 exige controle das contribuições em itens, enquanto o modelo anterior tratava itens apenas como logística. A decisão oficial é registrar `items_to_bring.contribution_value` como valor total de contribuição.
- A regra anterior que dizia que somente juros e desperdício alteravam o valor final foi substituída pela regra acima: contribuições entregues também reduzem o saldo devedor, sem se tornarem crédito reembolsável.
- `DER.md` estava ausente apesar de ser citado como referência. Ele foi recriado a partir das migrations e do schema oficial.

## Estado reconciliado

As tabelas duplicadas do modelo anterior, incluindo `consumptions` e `consumption_participants`, foram removidas pela migration de reconciliação. O snapshot dos dados anteriores está em `migration-snapshots/` apenas para auditoria.
