-- Modelo "Brilho": bijuterias, semijoias e acessórios (fotos quadradas, fundo claro, dourado).
insert into public.templates (code, name, description, position, default_theme) values
  ('brilho', 'Brilho', 'Bijuterias, semijoias e acessórios', 5,
   '{"primary":"#1C1917","secondary":"#FFFFFF","accent":"#B8945A","font_heading":"Cormorant","font_body":"Inter","radius":"0.25rem"}')
on conflict (code) do nothing;
