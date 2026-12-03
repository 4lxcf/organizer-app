create table if not exists public.tasks (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  title text not null,
  description text not null default '',
  start_date date,
  end_date date,
  start_time time,
  end_time time,
  end_time_auto_suggested boolean not null default false,
  area text not null default 'Outros',
  priority text not null default 'Quando der',
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  done boolean not null default false,
  recurrence jsonb,
  schedule_overrides jsonb not null default '{}'::jsonb,
  completed_occurrences jsonb not null default '[]'::jsonb,
  extra_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (jsonb_typeof(schedule_overrides) = 'object'),
  check (jsonb_typeof(completed_occurrences) = 'array'),
  check (jsonb_typeof(extra_data) = 'object')
);

create table if not exists public.appointments (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  title text not null,
  description text not null default '',
  event_date date not null,
  start_time time,
  end_time time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  check (end_time is null or (start_time is not null and end_time > start_time))
);

create table if not exists public.habits (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  title text not null,
  emoji text not null default '✦',
  completed_days text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);sim

create table if not exists public.finance_accounts (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  bank text not null default '',
  type text not null default 'Conta Corrente',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.finance_categories (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('income', 'expense')),
  name text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, name)
);

create table if not exists public.finance_transactions (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  account_id text not null,
  title text not null,
  kind text not null check (kind in ('income', 'expense')),
  amount numeric(14, 2) not null default 0 check (amount >= 0),
  transaction_date date,
  category text not null default 'Geral',
  paid boolean not null default false,
  recurrence jsonb,
  paid_occurrences jsonb not null default '[]'::jsonb,
  excluded_occurrences jsonb not null default '[]'::jsonb,
  extra_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, account_id)
    references public.finance_accounts (user_id, id) on delete restrict,
  check (jsonb_typeof(paid_occurrences) = 'array'),
  check (jsonb_typeof(excluded_occurrences) = 'array'),
  check (jsonb_typeof(extra_data) = 'object')
);

create table if not exists public.goals (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  title text not null,
  current_amount numeric(14, 2) not null default 0,
  target_amount numeric(14, 2) not null default 0,
  deadline date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.journal_entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null,
  content text not null,
  entry_date date,
  mood text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  theme text not null default 'light' check (theme in ('light', 'dark')),
  updated_at timestamptz not null default now()
);

create index if not exists tasks_user_date_idx
  on public.tasks (user_id, start_date, start_time);
create index if not exists appointments_user_date_idx
  on public.appointments (user_id, event_date, start_time);
create index if not exists habits_user_idx
  on public.habits (user_id);
create index if not exists finance_transactions_user_date_idx
  on public.finance_transactions (user_id, transaction_date);
create index if not exists finance_transactions_user_account_date_idx
  on public.finance_transactions (user_id, account_id, transaction_date);
create index if not exists goals_user_idx
  on public.goals (user_id);
create index if not exists journal_entries_user_date_idx
  on public.journal_entries (user_id, entry_date);

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'tasks',
    'appointments',
    'habits',
    'finance_accounts',
    'finance_categories',
    'finance_transactions',
    'goals',
    'journal_entries',
    'user_preferences'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from anon, authenticated', table_name);
    execute format('grant select on table public.%I to authenticated', table_name);
    execute format('drop policy if exists "Users manage own rows" on public.%I', table_name);
    execute format(
      'create policy "Users manage own rows" on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      table_name
    );
  end loop;
end
$$;

do $migration$
declare
  legacy_row record;
  item jsonb;
  category_kind text;
  category_name text;
  account_id text;
begin
  if to_regclass('public.user_data') is not null then
    for legacy_row in execute 'select user_id, data from public.user_data' loop
      for item in
        select value
        from jsonb_array_elements(
          case when jsonb_typeof(legacy_row.data -> 'accounts') = 'array'
            then legacy_row.data -> 'accounts' else '[]'::jsonb end
        )
      loop
        if nullif(item ->> 'id', '') is not null then
          insert into public.finance_accounts (user_id, id, name, bank, type)
          values (
            legacy_row.user_id,
            item ->> 'id',
            coalesce(nullif(item ->> 'name', ''), 'Conta Principal'),
            coalesce(item ->> 'bank', ''),
            coalesce(nullif(item ->> 'type', ''), 'Conta Corrente')
          )
          on conflict (user_id, id) do nothing;
        end if;
      end loop;

      if not exists (
        select 1 from public.finance_accounts where user_id = legacy_row.user_id
      ) then
        insert into public.finance_accounts (user_id, id, name, bank, type)
        values (legacy_row.user_id, 'account-default', 'Conta Principal', '', 'Conta Corrente')
        on conflict (user_id, id) do nothing;
      end if;

      for item in
        select value
        from jsonb_array_elements(
          case when jsonb_typeof(legacy_row.data -> 'tasks') = 'array'
            then legacy_row.data -> 'tasks' else '[]'::jsonb end
        )
      loop
        if nullif(item ->> 'id', '') is not null and nullif(item ->> 'title', '') is not null then
          insert into public.tasks (
            user_id, id, title, description, start_date, end_date, start_time, end_time,
            end_time_auto_suggested, area, priority, status, done, recurrence,
            schedule_overrides, completed_occurrences, extra_data
          )
          values (
            legacy_row.user_id,
            item ->> 'id',
            item ->> 'title',
            coalesce(item ->> 'description', ''),
            nullif(item ->> 'date', '')::date,
            coalesce(nullif(item ->> 'endDate', ''), nullif(item -> 'recurrence' ->> 'endDate', ''))::date,
            nullif(item ->> 'time', '')::time,
            nullif(item ->> 'endTime', '')::time,
            coalesce((item ->> 'endTimeAutoSuggested')::boolean, false),
            coalesce(nullif(item ->> 'area', ''), 'Outros'),
            case item ->> 'priority'
              when 'Fazer agora' then 'Urgente e Importante'
              when 'Agendar' then 'Importante'
              when 'Delegar' then 'Urgente'
              when 'Avaliar' then 'Quando der'
              when 'Alta' then 'Urgente e Importante'
              else coalesce(nullif(item ->> 'priority', ''), 'Quando der')
            end,
            case
              when coalesce((item ->> 'done')::boolean, false) or item ->> 'status' = 'done' then 'done'
              when item ->> 'status' = 'doing' then 'doing'
              else 'todo'
            end,
            coalesce((item ->> 'done')::boolean, item ->> 'status' = 'done', false),
            case when jsonb_typeof(item -> 'recurrence') = 'object'
              then item -> 'recurrence' - 'endDate' else null end,
            case when jsonb_typeof(item -> 'scheduleOverrides') = 'object'
              then item -> 'scheduleOverrides' else '{}'::jsonb end,
            case when jsonb_typeof(item -> 'completedOccurrences') = 'array'
              then item -> 'completedOccurrences' else '[]'::jsonb end,
            coalesce(item - array[
              'id', 'title', 'description', 'date', 'endDate', 'time', 'endTime',
              'endTimeAutoSuggested', 'area', 'priority', 'status', 'done',
              'recurrence', 'scheduleOverrides', 'completedOccurrences'
            ]::text[], '{}'::jsonb)
          )
          on conflict (user_id, id) do nothing;
        end if;
      end loop;

      for item in
        select value
        from jsonb_array_elements(
          case when jsonb_typeof(legacy_row.data -> 'habits') = 'array'
            then legacy_row.data -> 'habits' else '[]'::jsonb end
        )
      loop
        if nullif(item ->> 'id', '') is not null and nullif(item ->> 'title', '') is not null then
          insert into public.habits (user_id, id, title, emoji, completed_days)
          values (
            legacy_row.user_id,
            item ->> 'id',
            item ->> 'title',
            coalesce(nullif(item ->> 'emoji', ''), '✦'),
            array(
              select jsonb_array_elements_text(
                case when jsonb_typeof(item -> 'days') = 'array'
                  then item -> 'days' else '[]'::jsonb end
              )
            )
          )
          on conflict (user_id, id) do nothing;
        end if;
      end loop;

      foreach category_kind in array array['income', 'expense'] loop
        for category_name in
          select value
          from jsonb_array_elements_text(
            case when jsonb_typeof(legacy_row.data -> 'financeCategories' -> category_kind) = 'array'
              then legacy_row.data -> 'financeCategories' -> category_kind else '[]'::jsonb end
          )
        loop
          insert into public.finance_categories (user_id, kind, name)
          values (legacy_row.user_id, category_kind, category_name)
          on conflict (user_id, kind, name) do nothing;
        end loop;
      end loop;

      for item in
        select value
        from jsonb_array_elements(
          case when jsonb_typeof(legacy_row.data -> 'transactions') = 'array'
            then legacy_row.data -> 'transactions' else '[]'::jsonb end
        )
      loop
        if nullif(item ->> 'id', '') is not null
          and nullif(item ->> 'title', '') is not null
          and item ->> 'type' in ('income', 'expense') then
          account_id := nullif(item ->> 'accountId', '');
          if account_id is null or not exists (
            select 1 from public.finance_accounts
            where user_id = legacy_row.user_id and id = account_id
          ) then
            select id into account_id
            from public.finance_accounts
            where user_id = legacy_row.user_id
            order by id
            limit 1;
          end if;
          insert into public.finance_transactions (
            user_id, id, account_id, title, kind, amount, transaction_date,
            category, paid, recurrence, paid_occurrences, excluded_occurrences, extra_data
          )
          values (
            legacy_row.user_id,
            item ->> 'id',
            account_id,
            item ->> 'title',
            item ->> 'type',
            coalesce(nullif(item ->> 'amount', '')::numeric, 0),
            nullif(item ->> 'date', '')::date,
            coalesce(nullif(item ->> 'category', ''), 'Geral'),
            coalesce((item ->> 'paid')::boolean, false),
            case when jsonb_typeof(item -> 'recurrence') = 'object' then item -> 'recurrence' else null end,
            case when jsonb_typeof(item -> 'paidOccurrences') = 'array'
              then item -> 'paidOccurrences' else '[]'::jsonb end,
            case when jsonb_typeof(item -> 'excludedOccurrences') = 'array'
              then item -> 'excludedOccurrences' else '[]'::jsonb end,
            coalesce(item - array[
              'id', 'accountId', 'title', 'type', 'amount', 'date', 'category',
              'paid', 'recurrence', 'paidOccurrences', 'excludedOccurrences'
            ]::text[], '{}'::jsonb)
          )
          on conflict (user_id, id) do nothing;
        end if;
      end loop;

      for item in
        select value
        from jsonb_array_elements(
          case when jsonb_typeof(legacy_row.data -> 'goals') = 'array'
            then legacy_row.data -> 'goals' else '[]'::jsonb end
        )
      loop
        if nullif(item ->> 'id', '') is not null and nullif(item ->> 'title', '') is not null then
          insert into public.goals (user_id, id, title, current_amount, target_amount, deadline)
          values (
            legacy_row.user_id,
            item ->> 'id',
            item ->> 'title',
            coalesce(nullif(item ->> 'current', '')::numeric, 0),
            coalesce(nullif(item ->> 'target', '')::numeric, 0),
            nullif(item ->> 'deadline', '')::date
          )
          on conflict (user_id, id) do nothing;
        end if;
      end loop;

      for item in
        select value
        from jsonb_array_elements(
          case when jsonb_typeof(legacy_row.data -> 'entries') = 'array'
            then legacy_row.data -> 'entries' else '[]'::jsonb end
        )
      loop
        if nullif(item ->> 'id', '') is not null and nullif(item ->> 'content', '') is not null then
          insert into public.journal_entries (user_id, id, content, entry_date, mood)
          values (
            legacy_row.user_id,
            item ->> 'id',
            item ->> 'content',
            nullif(item ->> 'date', '')::date,
            nullif(item ->> 'mood', '')
          )
          on conflict (user_id, id) do nothing;
        end if;
      end loop;

      insert into public.user_preferences (user_id, theme)
      values (
        legacy_row.user_id,
        case when legacy_row.data ->> 'theme' = 'dark' then 'dark' else 'light' end
      )
      on conflict (user_id) do nothing;
    end loop;
  end if;
end
$migration$;

create or replace function public.save_app_state(p_state jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_user_id uuid := (select auth.uid());
  category_kind text;
begin
  if current_user_id is null then
    raise exception 'Authentication is required to save app data.';
  end if;
  if jsonb_typeof(p_state) is distinct from 'object'
    or jsonb_typeof(p_state -> 'tasks') is distinct from 'array'
    or jsonb_typeof(p_state -> 'habits') is distinct from 'array'
    or jsonb_typeof(p_state -> 'accounts') is distinct from 'array'
    or jsonb_typeof(p_state -> 'transactions') is distinct from 'array'
    or jsonb_typeof(p_state -> 'goals') is distinct from 'array'
    or jsonb_typeof(p_state -> 'entries') is distinct from 'array'
    or (p_state ? 'appointments' and jsonb_typeof(p_state -> 'appointments') is distinct from 'array')
    or jsonb_typeof(p_state -> 'financeCategories') is distinct from 'object'
    or jsonb_typeof(p_state -> 'financeCategories' -> 'income') is distinct from 'array'
    or jsonb_typeof(p_state -> 'financeCategories' -> 'expense') is distinct from 'array' then
    raise exception 'App data has an invalid shape.';
  end if;

  insert into public.finance_accounts (user_id, id, name, bank, type, updated_at)
  select
    current_user_id,
    item ->> 'id',
    item ->> 'name',
    coalesce(item ->> 'bank', ''),
    coalesce(nullif(item ->> 'type', ''), 'Conta Corrente'),
    now()
  from jsonb_array_elements(p_state -> 'accounts') as rows(item)
  where nullif(item ->> 'id', '') is not null
    and nullif(item ->> 'name', '') is not null
  on conflict (user_id, id) do update set
    name = excluded.name,
    bank = excluded.bank,
    type = excluded.type,
    updated_at = excluded.updated_at;

  insert into public.tasks (
    user_id, id, title, description, start_date, end_date, start_time, end_time,
    end_time_auto_suggested, area, priority, status, done, recurrence,
    schedule_overrides, completed_occurrences, extra_data, updated_at
  )
  select
    current_user_id,
    item ->> 'id',
    item ->> 'title',
    coalesce(item ->> 'description', ''),
    nullif(item ->> 'date', '')::date,
    coalesce(nullif(item ->> 'endDate', ''), nullif(item -> 'recurrence' ->> 'endDate', ''))::date,
    nullif(item ->> 'time', '')::time,
    nullif(item ->> 'endTime', '')::time,
    coalesce((item ->> 'endTimeAutoSuggested')::boolean, false),
    coalesce(nullif(item ->> 'area', ''), 'Outros'),
    case item ->> 'priority'
      when 'Fazer agora' then 'Urgente e Importante'
      when 'Agendar' then 'Importante'
      when 'Delegar' then 'Urgente'
      when 'Avaliar' then 'Quando der'
      when 'Alta' then 'Urgente e Importante'
      else coalesce(nullif(item ->> 'priority', ''), 'Quando der')
    end,
    case
      when coalesce((item ->> 'done')::boolean, false) or item ->> 'status' = 'done' then 'done'
      when item ->> 'status' = 'doing' then 'doing'
      else 'todo'
    end,
    coalesce((item ->> 'done')::boolean, item ->> 'status' = 'done', false),
    case when jsonb_typeof(item -> 'recurrence') = 'object'
      then item -> 'recurrence' - 'endDate' else null end,
    case when jsonb_typeof(item -> 'scheduleOverrides') = 'object'
      then item -> 'scheduleOverrides' else '{}'::jsonb end,
    case when jsonb_typeof(item -> 'completedOccurrences') = 'array'
      then item -> 'completedOccurrences' else '[]'::jsonb end,
    coalesce(item - array[
      'id', 'title', 'description', 'date', 'endDate', 'time', 'endTime',
      'endTimeAutoSuggested', 'area', 'priority', 'status', 'done',
      'recurrence', 'scheduleOverrides', 'completedOccurrences'
    ]::text[], '{}'::jsonb),
    now()
  from jsonb_array_elements(p_state -> 'tasks') as rows(item)
  where nullif(item ->> 'id', '') is not null
    and nullif(item ->> 'title', '') is not null
  on conflict (user_id, id) do update set
    title = excluded.title,
    description = excluded.description,
    start_date = excluded.start_date,
    end_date = excluded.end_date,
    start_time = excluded.start_time,
    end_time = excluded.end_time,
    end_time_auto_suggested = excluded.end_time_auto_suggested,
    area = excluded.area,
    priority = excluded.priority,
    status = excluded.status,
    done = excluded.done,
    recurrence = excluded.recurrence,
    schedule_overrides = excluded.schedule_overrides,
    completed_occurrences = excluded.completed_occurrences,
    extra_data = excluded.extra_data,
    updated_at = excluded.updated_at;

  if p_state ? 'appointments' then
    insert into public.appointments (
      user_id, id, title, description, event_date, start_time, end_time, updated_at
    )
    select
      current_user_id,
      item ->> 'id',
      item ->> 'title',
      coalesce(item ->> 'description', ''),
      (item ->> 'date')::date,
      nullif(item ->> 'time', '')::time,
      nullif(item ->> 'endTime', '')::time,
      now()
    from jsonb_array_elements(p_state -> 'appointments') as rows(item)
    where nullif(item ->> 'id', '') is not null
      and nullif(item ->> 'title', '') is not null
      and nullif(item ->> 'date', '') is not null
    on conflict (user_id, id) do update set
      title = excluded.title,
      description = excluded.description,
      event_date = excluded.event_date,
      start_time = excluded.start_time,
      end_time = excluded.end_time,
      updated_at = excluded.updated_at;

    delete from public.appointments existing
    where existing.user_id = current_user_id
      and not exists (
        select 1
        from jsonb_array_elements(p_state -> 'appointments') as rows(item)
        where rows.item ->> 'id' = existing.id
      );
  end if;

  insert into public.habits (user_id, id, title, emoji, completed_days, updated_at)
  select
    current_user_id,
    item ->> 'id',
    item ->> 'title',
    coalesce(nullif(item ->> 'emoji', ''), '✦'),
    array(
      select jsonb_array_elements_text(
        case when jsonb_typeof(item -> 'days') = 'array'
          then item -> 'days' else '[]'::jsonb end
      )
    ),
    now()
  from jsonb_array_elements(p_state -> 'habits') as rows(item)
  where nullif(item ->> 'id', '') is not null
    and nullif(item ->> 'title', '') is not null
  on conflict (user_id, id) do update set
    title = excluded.title,
    emoji = excluded.emoji,
    completed_days = excluded.completed_days,
    updated_at = excluded.updated_at;

  foreach category_kind in array array['income', 'expense'] loop
    insert into public.finance_categories (user_id, kind, name)
    select current_user_id, category_kind, category.value
    from jsonb_array_elements_text(p_state -> 'financeCategories' -> category_kind) as category(value)
    where nullif(category.value, '') is not null
    on conflict (user_id, kind, name) do nothing;

    delete from public.finance_categories existing
    where existing.user_id = current_user_id
      and existing.kind = category_kind
      and not exists (
        select 1
        from jsonb_array_elements_text(p_state -> 'financeCategories' -> category_kind) as category(value)
        where category.value = existing.name
      );
  end loop;

  insert into public.finance_transactions (
    user_id, id, account_id, title, kind, amount, transaction_date, category,
    paid, recurrence, paid_occurrences, excluded_occurrences, extra_data, updated_at
  )
  select
    current_user_id,
    item ->> 'id',
    item ->> 'accountId',
    item ->> 'title',
    item ->> 'type',
    coalesce(nullif(item ->> 'amount', '')::numeric, 0),
    nullif(item ->> 'date', '')::date,
    coalesce(nullif(item ->> 'category', ''), 'Geral'),
    coalesce((item ->> 'paid')::boolean, false),
    case when jsonb_typeof(item -> 'recurrence') = 'object' then item -> 'recurrence' else null end,
    case when jsonb_typeof(item -> 'paidOccurrences') = 'array'
      then item -> 'paidOccurrences' else '[]'::jsonb end,
    case when jsonb_typeof(item -> 'excludedOccurrences') = 'array'
      then item -> 'excludedOccurrences' else '[]'::jsonb end,
    coalesce(item - array[
      'id', 'accountId', 'title', 'type', 'amount', 'date', 'category',
      'paid', 'recurrence', 'paidOccurrences', 'excludedOccurrences'
    ]::text[], '{}'::jsonb),
    now()
  from jsonb_array_elements(p_state -> 'transactions') as rows(item)
  where nullif(item ->> 'id', '') is not null
    and nullif(item ->> 'title', '') is not null
    and item ->> 'type' in ('income', 'expense')
  on conflict (user_id, id) do update set
    account_id = excluded.account_id,
    title = excluded.title,
    kind = excluded.kind,
    amount = excluded.amount,
    transaction_date = excluded.transaction_date,
    category = excluded.category,
    paid = excluded.paid,
    recurrence = excluded.recurrence,
    paid_occurrences = excluded.paid_occurrences,
    excluded_occurrences = excluded.excluded_occurrences,
    extra_data = excluded.extra_data,
    updated_at = excluded.updated_at;

  delete from public.finance_transactions existing
  where existing.user_id = current_user_id
    and not exists (
      select 1
      from jsonb_array_elements(p_state -> 'transactions') as rows(item)
      where rows.item ->> 'id' = existing.id
    );

  delete from public.finance_accounts existing
  where existing.user_id = current_user_id
    and not exists (
      select 1
      from jsonb_array_elements(p_state -> 'accounts') as rows(item)
      where rows.item ->> 'id' = existing.id
    );

  insert into public.goals (user_id, id, title, current_amount, target_amount, deadline, updated_at)
  select
    current_user_id,
    item ->> 'id',
    item ->> 'title',
    coalesce(nullif(item ->> 'current', '')::numeric, 0),
    coalesce(nullif(item ->> 'target', '')::numeric, 0),
    nullif(item ->> 'deadline', '')::date,
    now()
  from jsonb_array_elements(p_state -> 'goals') as rows(item)
  where nullif(item ->> 'id', '') is not null
    and nullif(item ->> 'title', '') is not null
  on conflict (user_id, id) do update set
    title = excluded.title,
    current_amount = excluded.current_amount,
    target_amount = excluded.target_amount,
    deadline = excluded.deadline,
    updated_at = excluded.updated_at;

  insert into public.journal_entries (user_id, id, content, entry_date, mood, updated_at)
  select
    current_user_id,
    item ->> 'id',
    item ->> 'content',
    nullif(item ->> 'date', '')::date,
    nullif(item ->> 'mood', ''),
    now()
  from jsonb_array_elements(p_state -> 'entries') as rows(item)
  where nullif(item ->> 'id', '') is not null
    and nullif(item ->> 'content', '') is not null
  on conflict (user_id, id) do update set
    content = excluded.content,
    entry_date = excluded.entry_date,
    mood = excluded.mood,
    updated_at = excluded.updated_at;

  insert into public.user_preferences (user_id, theme, updated_at)
  values (
    current_user_id,
    case when p_state ->> 'theme' = 'dark' then 'dark' else 'light' end,
    now()
  )
  on conflict (user_id) do update set
    theme = excluded.theme,
    updated_at = excluded.updated_at;

  delete from public.tasks existing
  where existing.user_id = current_user_id
    and not exists (
      select 1
      from jsonb_array_elements(p_state -> 'tasks') as rows(item)
      where rows.item ->> 'id' = existing.id
    );
  delete from public.habits existing
  where existing.user_id = current_user_id
    and not exists (
      select 1
      from jsonb_array_elements(p_state -> 'habits') as rows(item)
      where rows.item ->> 'id' = existing.id
    );
  delete from public.goals existing
  where existing.user_id = current_user_id
    and not exists (
      select 1
      from jsonb_array_elements(p_state -> 'goals') as rows(item)
      where rows.item ->> 'id' = existing.id
    );
  delete from public.journal_entries existing
  where existing.user_id = current_user_id
    and not exists (
      select 1
      from jsonb_array_elements(p_state -> 'entries') as rows(item)
      where rows.item ->> 'id' = existing.id
    );

  if to_regclass('public.user_data') is not null then
    execute 'delete from public.user_data where user_id = $1' using current_user_id;
  end if;
end
$function$;

revoke all on function public.save_app_state(jsonb) from public, anon;
grant execute on function public.save_app_state(jsonb) to authenticated;
