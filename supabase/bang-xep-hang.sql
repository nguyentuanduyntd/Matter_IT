-- Chạy một lần trong Supabase → SQL Editor, sau schema.sql. Chạy lại cũng không sao.

-- 1. Tên không tự hiện công khai: người học phải tự bật trong phần tài khoản.
alter table public.profiles alter column show_on_leaderboard set default false;

-- 2. Điểm trên bảng không được cao hơn số bài đã ghi trong user_progress.
-- shortcut: bài chấm trên máy người học nên ai cố ý vẫn ghi khống được từng bài; muốn chặn hẳn phải chấm trên máy chủ
create or replace function public.cap_leaderboard_score()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select least(new.completed_items, count(*)), least(new.completed_lessons, count(distinct split_part(p.item_key, '#', 1)))
    into new.completed_items, new.completed_lessons
    from public.user_progress p
    where p.user_id = new.user_id;
  return new;
end;
$$;

create or replace trigger leaderboard_entries_cap_score
  before insert or update on public.leaderboard_entries
  for each row execute function public.cap_leaderboard_score();
