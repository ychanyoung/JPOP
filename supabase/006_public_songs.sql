-- 006: 운영자가 올리는 "전체 곡" (005 다음에 실행)
--  - songs.is_public = true 인 곡은 로그인한 모든 계정이 볼 수 있다 (수정은 올린 사람만)
--  - is_public 은 운영자 계정만 켤 수 있다
--  - 다른 계정의 외움 표시는 song_progress 에 계정별로 따로 저장한다
alter table public.songs add column if not exists is_public boolean not null default false;
create index if not exists songs_public_idx on public.songs (created_at) where is_public and deleted_at is null;

drop policy if exists "own select" on public.songs;
drop policy if exists "own insert" on public.songs;
drop policy if exists "own update" on public.songs;

create policy "own select" on public.songs for select to authenticated
  using ((select auth.uid()) = user_id or (is_public and deleted_at is null));
create policy "own insert" on public.songs for insert to authenticated
  with check ((select auth.uid()) = user_id and (not is_public or public.is_owner()));
create policy "own update" on public.songs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (not is_public or public.is_owner()));

-- 전체 곡에 대한 계정별 외움 표시 (외운 단어 id 목록)
create table if not exists public.song_progress (
  user_id    uuid        not null default auth.uid() references auth.users(id) on delete cascade,
  song_owner uuid        not null,
  song_id    text        not null,
  known      jsonb       not null default '[]'::jsonb
             check (jsonb_typeof(known) = 'array' and jsonb_array_length(known) <= 2000
                    and octet_length(known::text) <= 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, song_owner, song_id)
);
alter table public.song_progress enable row level security;

create policy "own progress select" on public.song_progress for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "own progress insert" on public.song_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "own progress update" on public.song_progress for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

revoke all on public.song_progress from anon, authenticated;
grant select, insert, update on public.song_progress to authenticated;

-- 공개된 곡에 대해서만 기록할 수 있게 (아무 id로 행을 무한히 만들지 못하게)
create or replace function public.song_progress_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if not exists (select 1 from public.songs
                 where user_id = new.song_owner and id = new.song_id and is_public) then
    raise exception '전체 곡이 아니에요' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists song_progress_check on public.song_progress;
create trigger song_progress_check before insert or update on public.song_progress
  for each row execute function public.song_progress_check();
