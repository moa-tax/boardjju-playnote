-- Claude에게 게임과 구매 기록 추가를 맡기는 전용 키 만들기 (setup.sql을 실행한 뒤에)
-- 이 키로는 게임 정보를 넣거나 채우고 구매 기록을 추가하는 것만 돼요. 지우기, 플레이 기록·메모·장부 읽기는 안 돼요.
-- 실행하면 맨 아래 결과에 키가 한 번만 나와요. 다시 실행하면 새 키가 나오고 예전 키는 못 쓰게 돼요.
-- 그만 맡기려면: delete from public.claude_key;
create table if not exists public.claude_key (one boolean primary key default true check (one), hash text not null);
alter table public.claude_key enable row level security;
revoke all on public.claude_key from anon, authenticated;

create or replace function public.claude_add(games jsonb default '[]', ledger jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  k text := coalesce(nullif(current_setting('request.headers', true), '')::json->>'x-claude-key', '');
  g jsonb; r jsonb; d jsonb; gid text; lid text; n int; done jsonb := '[]';
  fields text[] := array['name','alias','owned','wait','eta','exp','parent','extras','wish','want','genres','low','high','short','long',
                         'players','time','weight','geekRating','bgg','life','cover','card','price','link'];
begin
  if not exists (select 1 from public.claude_key c where c.hash = encode(sha256(convert_to(k, 'utf8')), 'hex')) then
    raise exception '키가 맞지 않아요' using errcode = '42501';
  end if;
  if jsonb_typeof(games) <> 'array' or jsonb_typeof(ledger) <> 'array' or jsonb_array_length(games) + jsonb_array_length(ledger) > 100 then
    raise exception '형식이 맞지 않아요' using errcode = '22023';
  end if;
  for g in select value from jsonb_array_elements(games) loop
    if coalesce(trim(g->>'name'), '') = '' then raise exception '게임 이름이 없어요' using errcode = '22023'; end if;
    select coalesce(jsonb_object_agg(e.key, e.value), '{}') into d from jsonb_each(g) e where e.key = any(fields);
    gid := public.claude_find(g->>'name');
    if gid is null then
      gid := gen_random_uuid()::text;
      insert into public.docs values ('games', gid, '{"pri":2}'::jsonb || d || jsonb_build_object('at', floor(extract(epoch from clock_timestamp()) * 1000)));
      done := done || jsonb_build_object('game', g->>'name', 'result', '추가');
    else
      update public.docs set data = data || (d - 'name') where col = 'games' and id = gid;
      done := done || jsonb_build_object('game', g->>'name', 'result', '있던 게임에 채움');
    end if;
  end loop;
  for r in select value from jsonb_array_elements(ledger) loop
    if coalesce(trim(r->>'name'), '') = '' then raise exception '이름이 없어요' using errcode = '22023'; end if;
    select coalesce(jsonb_object_agg(e.key, e.value), '{}') into d from jsonb_each(r) e
      where e.key in ('name','date','kind','currency','amount','store','edition');
    gid := public.claude_find(r->>'name');
    if gid is not null then d := d || jsonb_build_object('games', jsonb_build_array(gid)); end if;
    lid := 'c-' || md5(concat_ws('|', r->>'name', r->>'date', r->>'kind', r->>'amount', r->>'store'));
    insert into public.docs values ('ledger', lid, '{"date":"","currency":"KRW"}'::jsonb || d) on conflict do nothing;
    get diagnostics n = row_count;
    done := done || jsonb_build_object('ledger', r->>'name', 'result', case when n = 1 then '추가' else '이미 있음' end);
  end loop;
  return done;
end $$;

create or replace function public.claude_find(q text) returns text
language sql stable set search_path = '' as $$
  select d.id from public.docs d
  where d.col = 'games' and (
    lower(regexp_replace(d.data->>'name', '\s', '', 'g')) = lower(regexp_replace(q, '\s', '', 'g'))
    or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(d.data->'alias') = 'array' then d.data->'alias' else '[]' end) a
               where lower(regexp_replace(a, '\s', '', 'g')) = lower(regexp_replace(q, '\s', '', 'g'))))
  order by d.id limit 1
$$;
revoke all on function public.claude_find(text) from public, anon, authenticated;
revoke all on function public.claude_add(jsonb, jsonb) from public, authenticated;
grant execute on function public.claude_add(jsonb, jsonb) to anon;

with k as (select 'jju_' || replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as key),
     s as (insert into public.claude_key (hash) select encode(sha256(convert_to(key, 'utf8')), 'hex') from k
           on conflict (one) do update set hash = excluded.hash returning 1)
select key as "Claude 전용 키 (이 값을 복사하세요)" from k, s;
