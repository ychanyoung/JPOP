-- JPOP 단어장 Supabase 스키마
-- Supabase 대시보드 > SQL Editor 에 붙여넣고, '본인이메일@gmail.com' 세 군데를 실제 Gmail로 바꾼 뒤 실행.

-- 노래 한 곡 = 한 행. 단어장은 vocab 칸에 JSON 배열로 저장
-- (단어장 항목을 지우면 배열에서 빼지 않고 항목에 deletedAt만 기록)
create table public.songs (
  user_id    uuid   not null default auth.uid() references auth.users(id) on delete cascade,
  id         text   not null check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  title      text   not null check (char_length(title)  between 1 and 300),
  artist     text   not null check (char_length(artist) between 1 and 300),
  lyrics     text   not null default '' check (char_length(lyrics) <= 50000),
  youtube    text   not null default '' check (char_length(youtube) <= 500),
  vocab      jsonb  not null default '[]'::jsonb check (jsonb_typeof(vocab) = 'array'),
  created_at bigint not null,
  updated_at bigint not null,
  deleted_at bigint,            -- 비어 있으면 사용 중, 값이 있으면 삭제한 시각(ms)
  primary key (user_id, id)
);

alter table public.songs enable row level security;

-- 본인 + 허용한 이메일만. DELETE 정책은 일부러 만들지 않음 (행을 진짜로 지울 수 없음)
create policy "own select" on public.songs for select to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt() ->> 'email') = '본인이메일@gmail.com');

create policy "own insert" on public.songs for insert to authenticated
  with check ((select auth.uid()) = user_id and (select auth.jwt() ->> 'email') = '본인이메일@gmail.com');

create policy "own update" on public.songs for update to authenticated
  using      ((select auth.uid()) = user_id and (select auth.jwt() ->> 'email') = '본인이메일@gmail.com')
  with check ((select auth.uid()) = user_id and (select auth.jwt() ->> 'email') = '본인이메일@gmail.com');

grant select, insert, update on public.songs to authenticated;

-- 실수로 지운 노래 되살리기 예시:
-- update public.songs set deleted_at = null where title = '노래 제목';
