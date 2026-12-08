-- 007: 가사 한글 해석 (006 다음에 실행)
--  - 가사 N번째 줄과 해석 N번째 줄이 짝 (빈 줄 위치도 같음)
--  - 가사와 같은 길이 제한 (50000자)
alter table public.songs add column if not exists translation text not null default '';
alter table public.songs drop constraint if exists songs_translation_len;
alter table public.songs add constraint songs_translation_len check (char_length(translation) <= 50000);
