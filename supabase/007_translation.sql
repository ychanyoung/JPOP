-- 007: 가사 한글 해석 (006 다음에 실행)
--  - 가사 N번째 줄과 해석 N번째 줄이 짝 (빈 줄 위치도 같음)
alter table public.songs add column if not exists translation text not null default '';
