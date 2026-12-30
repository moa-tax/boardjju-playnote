-- Supabase의 SQL Editor에 전체를 붙여넣고 한 번 실행하세요.
-- 사이트를 업데이트한 뒤 다시 실행해도 기록은 지워지지 않아요.
-- 먼저 Authentication > Users에서 내 계정을 하나 만들어 두어야 해요.
create table if not exists public.owner (uid uuid primary key references auth.users(id) on delete cascade);
create table if not exists public.docs (
  col text not null,
  id text not null check (length(id) between 1 and 100),
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 262144),
  primary key (col, id)
);
alter table public.docs drop constraint if exists docs_col_check;
alter table public.docs add constraint docs_col_check check (col in ('games','plays','bgg','ledger'));
alter table public.owner enable row level security;
alter table public.docs enable row level security;
revoke all on public.owner, public.docs from anon, authenticated;
grant select on public.owner to authenticated;
grant select, insert, update, delete on public.docs to authenticated;

drop policy if exists "own row" on public.owner;
create policy "own row" on public.owner for select to authenticated using (uid = auth.uid());
drop policy if exists "owner only" on public.docs;
create policy "owner only" on public.docs for all to authenticated
  using (exists (select 1 from public.owner o where o.uid = auth.uid()))
  with check (exists (select 1 from public.owner o where o.uid = auth.uid()));

-- 사진 보관함: 주소를 아는 사람은 사진을 볼 수 있고, 올리고 지우는 건 주인만 가능
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', true, 5242880, array['image/jpeg']) on conflict (id) do nothing;
drop policy if exists "owner photos" on storage.objects;
create policy "owner photos" on storage.objects for all to authenticated
  using (bucket_id = 'photos' and exists (select 1 from public.owner o where o.uid = auth.uid()))
  with check (bucket_id = 'photos' and exists (select 1 from public.owner o where o.uid = auth.uid()));

-- 방문자에게 보여 줄 책장: 보유·입고 예정 게임의 아래 항목만 공개해요.
-- 플레이 기록, 위시, 평점, 구매 금액, 방출, 슬리브, 비공개 메모는 나가지 않아요.
create or replace function public.public_shelf() returns setof jsonb
language sql stable security definer set search_path = '' as $$
  select (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(d.data) e
          where e.key in ('name','cover','photo','genres','low','high','short','long','players','time','weight','geekRating',
                          'exp','parent','extras','owned','wait','eta','publicNote','bgg','life','card'))
         || jsonb_build_object('id', d.id)
  from public.docs d
  where d.col = 'games' and coalesce(d.data->'out', 'null'::jsonb) = 'null'::jsonb
    and (d.data->>'owned' = 'true' or d.data->>'wait' = 'true')
$$;
revoke all on function public.public_shelf() from public;
grant execute on function public.public_shelf() to anon, authenticated;

-- 가장 먼저 만든 계정 하나를 주인으로 등록
insert into public.owner select id from auth.users where not exists (select 1 from public.owner) order by created_at limit 1;
