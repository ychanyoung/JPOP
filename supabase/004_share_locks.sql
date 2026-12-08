-- 004: 전달 제한 보강 2 (003 다음에 실행)
--  - 동시에 여러 번 보내도 제한을 넘지 않도록 개수를 세기 전에 잠금
--  - 대기 중 제한을 "보낸 사람 + 받는 사람" 기준 5건으로 (한 사람이 남의 받은함을 막지 못하게),
--    받는 사람 전체 기준은 200건으로 넉넉하게
create or replace function public.shares_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at   := now();
  new.status       := 'pending';
  new.responded_at := null;
  if public.is_owner() then return new; end if;

  perform pg_advisory_xact_lock(hashtextextended('share-from:' || new.from_user::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('share-to:' || new.to_email, 0));

  if (select count(*) from public.shares
      where from_user = new.from_user and created_at > now() - interval '24 hours') >= 10 then
    raise exception '전달은 하루 10번까지 할 수 있어요' using errcode = 'P0001';
  end if;
  if (select count(*) from public.shares
      where from_user = new.from_user and to_email = new.to_email and status = 'pending') >= 5 then
    raise exception '이 사람이 아직 확인하지 않은 전달이 5건 있어요. 확인한 뒤에 다시 보내 주세요' using errcode = 'P0001';
  end if;
  if (select count(*) from public.shares
      where to_email = new.to_email and status = 'pending') >= 200 then
    raise exception '받는 사람에게 아직 확인하지 않은 전달이 너무 많아요' using errcode = 'P0001';
  end if;
  return new;
end $$;
