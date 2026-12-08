-- 005: 보낸 사람이 아직 확인되지 않은 전달을 취소 (004 다음에 실행)
--  - 기록은 지우지 않고 status를 'canceled'로 바꾼다
--  - 취소한 전달도 하루 10번 횟수에는 그대로 들어간다
alter table public.shares drop constraint if exists shares_status_check;
alter table public.shares add constraint shares_status_check
  check (status in ('pending', 'accepted', 'declined', 'canceled'));

create or replace function public.cancel_share(share_id uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  update public.shares
     set status = 'canceled', responded_at = now()
   where id = share_id and from_user = auth.uid() and status = 'pending';
  return found;
end $$;

revoke all on function public.cancel_share(uuid) from public, anon;
grant execute on function public.cancel_share(uuid) to authenticated;
