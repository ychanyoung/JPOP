-- 003: 전달 제한 보강 (002 다음에 실행)
--  - created_at, status 등을 보내는 쪽이 조작해 하루 제한을 피하지 못하게 서버 값으로 강제
--  - 한 사람에게 쌓일 수 있는 대기 중 전달 30건 제한 (스팸 방지)
create or replace function public.shares_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at   := now();
  new.status       := 'pending';
  new.responded_at := null;
  if public.is_owner() then return new; end if;
  if (select count(*) from public.shares
      where from_user = new.from_user and created_at > now() - interval '24 hours') >= 10 then
    raise exception '전달은 하루 10번까지 할 수 있어요' using errcode = 'P0001';
  end if;
  if (select count(*) from public.shares
      where to_email = new.to_email and status = 'pending') >= 30 then
    raise exception '받는 사람에게 아직 확인하지 않은 전달이 너무 많아요' using errcode = 'P0001';
  end if;
  return new;
end $$;
