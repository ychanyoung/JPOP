-- 002: 모든 Google 계정 사용 + 단어장 전달
-- schema.sql 을 실행한 뒤에 이어서 실행한다.
-- 운영자(아래 이메일)는 곡 수, 전달 횟수 제한을 받지 않는다.

-- 1) songs: 이메일 조건을 빼고 "본인 행만" 규칙으로 바꾼다 (DELETE 정책은 계속 없음)
drop policy if exists "own select" on public.songs;
drop policy if exists "own insert" on public.songs;
drop policy if exists "own update" on public.songs;

create policy "own select" on public.songs for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own insert" on public.songs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "own update" on public.songs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- 운영자 판별
create or replace function public.is_owner() returns boolean
language sql stable as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'yooncy0511@gmail.com'
$$;

-- 2) 곡 수 제한: 운영자가 아니면 삭제되지 않은 곡 200곡까지
create or replace function public.songs_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_owner() then return new; end if;
  if new.deleted_at is null and (tg_op = 'INSERT' or old.deleted_at is not null) then
    if (select count(*) from public.songs
        where user_id = new.user_id and deleted_at is null and id <> new.id) >= 200 then
      raise exception '곡은 계정당 200곡까지 저장할 수 있어요' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists songs_limit on public.songs;
create trigger songs_limit before insert or update on public.songs
  for each row execute function public.songs_limit();

-- 3) 전달함: 보낸 시점의 곡 묶음을 그대로 담아 둔다 (받는 사람이 받기를 누르면 자기 단어장으로 복사)
create table public.shares (
  id           uuid        primary key default gen_random_uuid(),
  from_user    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  from_email   text        not null,
  to_email     text        not null check (to_email = lower(to_email) and to_email ~ '^[^@\s]+@[^@\s]+$'),
  songs        jsonb       not null check (jsonb_typeof(songs) = 'array' and jsonb_array_length(songs) between 1 and 200
                                            and octet_length(songs::text) <= 3000000),
  status       text        not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz
);
create index shares_to_email_idx on public.shares (to_email, status);
create index shares_from_user_idx on public.shares (from_user, created_at);

alter table public.shares enable row level security;

-- 보낸 사람 = 나, 보낸 사람 이메일 = 내 로그인 이메일 (위조 불가)
create policy "send" on public.shares for insert to authenticated
  with check (from_user = (select auth.uid())
              and from_email = lower((select auth.jwt() ->> 'email'))
              and status = 'pending' and responded_at is null);

-- 내가 보냈거나 나에게 온 것만 보임
create policy "read mine" on public.shares for select to authenticated
  using (from_user = (select auth.uid()) or to_email = lower((select auth.jwt() ->> 'email')));

-- 받는 사람만, 대기 중인 것의 상태만 바꿀 수 있음
create policy "respond" on public.shares for update to authenticated
  using (to_email = lower((select auth.jwt() ->> 'email')) and status = 'pending')
  with check (to_email = lower((select auth.jwt() ->> 'email')) and status in ('accepted', 'declined'));

grant select, insert on public.shares to authenticated;
grant update (status, responded_at) on public.shares to authenticated;

-- 4) 전달 횟수 제한: 운영자가 아니면 24시간에 10번
create or replace function public.shares_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_owner() then return new; end if;
  if (select count(*) from public.shares
      where from_user = new.from_user and created_at > now() - interval '24 hours') >= 10 then
    raise exception '전달은 하루 10번까지 할 수 있어요' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger shares_limit before insert on public.shares
  for each row execute function public.shares_limit();
