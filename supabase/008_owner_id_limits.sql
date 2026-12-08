-- 008: 운영자 판별을 계정 id로, 곡 수 제한 보강 (007 다음에 실행)
--  - 이메일은 다른 로그인 방식에서 확인 없이 쓰일 수 있으므로 고정된 계정 id로 판별
--  - 곡 수 제한: 동시에 넣어도 넘지 않게 잠금, 삭제된 곡까지 포함한 기록은 계정당 1000개
--  - 단어장 크기 제한

create or replace function public.is_owner() returns boolean
language sql stable as $$
  select coalesce((select auth.uid()) = 'ebf06e85-4d1f-4137-a2ac-710cdc1d6168'::uuid, false)
$$;

create or replace function public.songs_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_owner() then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('songs:' || new.user_id::text, 0));
  if tg_op = 'INSERT' and (select count(*) from public.songs where user_id = new.user_id) >= 1000 then
    raise exception '곡 기록은 계정당 1000개까지예요 (삭제한 곡 포함)' using errcode = 'P0001';
  end if;
  if new.deleted_at is null and (tg_op = 'INSERT' or old.deleted_at is not null) then
    if (select count(*) from public.songs
        where user_id = new.user_id and deleted_at is null and id <> new.id) >= 200 then
      raise exception '곡은 계정당 200곡까지 저장할 수 있어요' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

alter table public.songs drop constraint if exists songs_vocab_size;
alter table public.songs add constraint songs_vocab_size
  check (jsonb_array_length(vocab) <= 3000 and octet_length(vocab::text) <= 2000000);
