insert into public.boards (name, slug, background_color)
values ('Welcome Board', 'welcome-board', '#F6F1E8')
on conflict (slug) do update
set name = excluded.name,
    background_color = excluded.background_color,
    updated_at = timezone('utc', now());

insert into public.board_items (board_id, kind, payload)
select
  id,
  'sticky',
  '{
    "x": 170,
    "y": 170,
    "width": 280,
    "height": 180,
    "color": "#FFF0B8",
    "text": "Supabase に接続して、ここから共同編集を始められます。"
  }'::jsonb
from public.boards
where slug = 'welcome-board';
