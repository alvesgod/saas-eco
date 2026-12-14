-- Banners: subtítulo e texto do botão (layout profissional da vitrine).
-- link_url: '/...' = caminho DENTRO da loja (o app prefixa o endereço da loja); 'https://' = externo.
alter table public.banners
  add column subtitle text check (char_length(subtitle) <= 200),
  add column button_label text check (char_length(button_label) <= 40);
