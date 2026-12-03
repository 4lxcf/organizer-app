# Meu ritmo

Uma aplicação pessoal para organizar tarefas (com datas de início e fim e horários opcionais), compromissos independentes, calendário por hora nas visualizações de dia e semana, calendário mensal e suporte para arrastar e redimensionar tarefas entre datas e horários, hábitos, finanças, metas e diário.

## Como abrir

A aplicação publicada está disponível em [meu-ritmo-organizacao.netlify.app](https://meu-ritmo-organizacao.netlify.app/). É necessário ter conexão com a internet e entrar em uma conta para usar o app; os registros são salvos no Supabase.

Para executar localmente, sirva os arquivos em uma origem HTTP ou HTTPS e abra o endereço em um navegador moderno.

## Publicar atualizações

O projeto é estático e não precisa de etapa de build. A configuração [`netlify.toml`](./netlify.toml) publica a pasta raiz. Para publicar uma atualização manualmente, entre na Netlify, abra o site `meu-ritmo-organizacao` e use **Drop new files** para enviar novamente a pasta do projeto.

No Supabase, mantenha **Authentication → URL Configuration** com o endereço público acima como **Site URL**. Os redirecionamentos permitidos incluem `https://meu-ritmo-organizacao.netlify.app/**` e `http://localhost:3000/**` para desenvolvimento local.

As opções textuais dos menus de seleção são exibidas em ordem alfabética; valores numéricos, como dias do mês, mantêm a ordem crescente.

## Organização do código

O projeto segue uma separação inspirada em Clean Architecture e usa módulos ES nativos, sem etapa de build:

- `src/domain/`: regras puras do domínio, como datas, status, áreas e prioridades das tarefas.
- `src/application/`: casos de uso para criar, atualizar e mover tarefas.
- `src/infrastructure/`: persistência dos dados da conta no Supabase.
- `src/presentation/`: interface, renderização, eventos e estilos.
- `src/main.js`: composição das camadas e inicialização do app.

As dependências de regras seguem a direção apresentação → aplicação → domínio. `src/main.js` injeta o repositório Supabase após a autenticação; as regras de domínio não dependem da interface nem do navegador.

## Cadastro, login e sincronização

O cadastro e o login usam Supabase Auth com e-mail e senha. A senha é enviada diretamente ao Supabase Auth e não é salva pelo app. Para habilitar o armazenamento na nuvem:

1. No Supabase, execute (ou execute novamente para atualizar uma instalação existente) [`supabase/schema.sql`](./supabase/schema.sql) pelo SQL Editor. O script cria tabelas relacionais com políticas RLS por usuário e migra os dados existentes de `user_data`; mantenha essa tabela antiga durante a transição.
2. Em **Authentication → URL Configuration**, configure a URL pública do app como Site URL e permita os endereços de desenvolvimento usados para confirmar e-mail.
3. Habilite o provedor de e-mail em **Authentication → Sign In / Providers** e, se a confirmação de e-mail estiver ativa, confirme o endereço antes de entrar. Configure a política mínima de senha do Supabase para pelo menos 8 caracteres, alinhada ao formulário.

A URL do projeto e a chave pública `publishable` ficam em [`src/infrastructure/supabaseClient.js`](./src/infrastructure/supabaseClient.js). Essa chave pode ser usada no navegador; nunca coloque uma chave `service_role` ou outra chave secreta no código. Sem a tabela ou as permissões RLS configuradas, o app informa que não conseguiu carregar os dados.

Os dados são mantidos em tabelas relacionais separadas: `tasks`, `appointments`, `habits`, `finance_accounts`, `finance_categories`, `finance_transactions`, `goals`, `journal_entries` e `user_preferences`. Tarefas continuam no módulo Tarefas; compromissos são registros independentes, exibidos e gerenciados somente no Calendário. O script preserva os registros antigos de `user_data` durante a migração; depois do primeiro salvamento bem-sucedido pelo app atualizado, a cópia antiga daquele usuário é removida. Dados salvos anteriormente no navegador não são importados automaticamente; use **Dados e ajustes → Restaurar cópia** para importá-los.

Na tela de login e cadastro, o botão de tema alterna entre modo claro e escuro antes da autenticação. Essa preferência pré-login é guardada separadamente neste aparelho; depois de entrar, vale o tema salvo na conta.

## Calendário

Ao criar ou editar uma tarefa, informe o título; ao sair do campo, as palavras são formatadas com a inicial maiúscula. Se quiser, adicione uma descrição que se expande conforme o texto. Data, horário, área e prioridade ficam organizados em campos compactos; as datas e os horários são opcionais, mas tarefas recorrentes precisam de uma data de início. A opção **Repetir** fica acima dos detalhes de data e horário e pode ser ativada pelo botão de alternância. A recorrência pode ser diária, semanal (com seleção dos dias da semana) ou mensal. A data de fim da recorrência é a data de fim da tarefa; se ficar em branco, ela se repete indefinidamente. As conclusões de cada ocorrência são registradas separadamente. As áreas aparecem em ordem alfabética, com **Outros** para atividades sem uma área específica. As prioridades aparecem em ordem alfabética: **Importante**, **Quando der**, **Urgente** e **Urgente e Importante**. Para informar o horário em 24 horas (`HH:MM`), digite apenas os números nos campos de hora e minuto; os dois-pontos ficam fixos. Se a tarefa tiver horários, o mesmo intervalo se repete em cada dia selecionado. Para uma atividade que ocupa o dia todo, informe apenas as datas. O Calendário reúne tarefas com data e compromissos nas visualizações diária, semanal e mensal. Tarefas podem ser organizadas no módulo Tarefas e no Calendário; compromissos só podem ser criados, editados e visualizados no Calendário. Eles têm título, data, descrição e horários opcionais; sem horário, aparecem como eventos do dia todo. A legenda e o estilo dos cartões distinguem compromissos das tarefas. No mês, são exibidos até quatro eventos por dia, com acesso aos demais pela opção de eventos adicionais. Nas visualizações de dia e semana, a escala à esquerda indica os horários; arraste tarefas e use as alças para ajustar datas e horários.

Na tela de tarefas, alterne entre **Dia a Dia**, o Kanban (**A Fazer**, **Fazendo** e **Feito**) e os quadrantes de Eisenhower. Em Dia a Dia, a primeira coluna reúne as tarefas em atraso e as quatro seguintes mostram hoje e os próximos três dias; cada dia mostra a quantidade de tarefas pendentes. As tarefas são exibidas sem filtros de categoria, e as recorrentes mostram um ícone de repetição junto à frequência. Nas visualizações Dia a Dia, Kanban e Eisenhower, o círculo ao lado do título conclui ou reabre a tarefa; títulos concluídos ficam riscados e aparecem no fim da hierarquia. Ao informar um horário de início, o horário de fim é sugerido automaticamente uma hora depois e pode ser alterado manualmente. Arraste tarefas entre dias para alterar suas datas, entre colunas do Kanban para mudar o status ou entre quadrantes para alterar a prioridade. No Calendário, tarefas que abrangem várias datas aparecem como uma única faixa contínua nos dias visíveis; no mês, a faixa se divide ao passar para outra semana. Tarefas sem horário aparecem no início de cada dia ao qual estão associadas, antes das tarefas com horário; se abrangem vários dias, são exibidas como uma única faixa contínua por semana. A visualização mensal mostra até quatro eventos por dia, primeiro os sem horário e depois os ordenados cronologicamente; a etiqueta de eventos adicionais abre a visualização diária daquele dia. Nas visualizações de dia e semana, as tarefas sem horário ficam na linha **Sem horário** e mantêm o horário visível no cartão quando houver. O Kanban ordena por data e horário e, em caso de empate, por prioridade; Eisenhower ordena por data e horário. A data atual fica abaixo do nome do app na navegação lateral, e o controle de tema fica junto de **Dados e ajustes**.

Se a movimentação ou o redimensionamento de uma tarefa gerar sobreposição com outra, considerando toda a duração de ambas, o Calendário pede confirmação antes de prosseguir. Cancelar mantém a agenda original.

## Editar recorrências no calendário

Você pode arrastar e redimensionar uma ocorrência recorrente como qualquer outra tarefa. Depois da alteração, escolha se ela vale somente para aquela ocorrência ou para todas as ocorrências da série. Cancelar o aviso descarta a alteração.

## Contas em Finanças

Em **Finanças → Contas**, crie e edite contas informando nome, tipo e, opcionalmente, banco. Os tipos disponíveis são **Conta Corrente**, **Conta Salário**, **Investimento** e **Poupança**; também é possível cadastrar um tipo personalizado. Cada movimentação pertence a uma conta. O filtro **Conta** permite ver os valores, gráficos, categorias e lançamentos de uma conta específica ou de todas juntas. Lançamentos antigos são associados automaticamente à **Conta Principal**. Ao excluir uma conta, transfira seus lançamentos para outra conta para preservar o histórico.

## Dados e privacidade

Os registros do app são salvos na conta Supabase e sincronizados quando houver conexão. Em **Dados e ajustes**, o status informa se a sincronização está ativa, em andamento ou se há dados que ainda não foram atualizados na nuvem. Você também pode baixar uma cópia de segurança em JSON e restaurá-la; a restauração substitui os dados atuais da conta e pede confirmação antes de salvar.

Use **Dados e ajustes → Apagar todos os meus dados** para remover os registros da conta. Essa ação não pode ser desfeita.
