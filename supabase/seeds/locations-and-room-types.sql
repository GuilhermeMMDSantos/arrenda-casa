insert into public.provincias (nome)
values
  ('Bengo'),
  ('Benguela'),
  ('Bié'),
  ('Cabinda'),
  ('Cuando'),
  ('Cubango'),
  ('Cuanza Norte'),
  ('Cuanza Sul'),
  ('Cunene'),
  ('Huambo'),
  ('Huíla'),
  ('Icolo e Bengo'),
  ('Luanda'),
  ('Lunda Norte'),
  ('Lunda Sul'),
  ('Malanje'),
  ('Moxico'),
  ('Moxico Leste'),
  ('Namibe'),
  ('Uíge'),
  ('Zaire')
on conflict (nome) do nothing;

insert into public.tipos_compartimento (nome)
values
  ('Sala'),
  ('Quarto'),
  ('Cozinha'),
  ('Casa de banho'),
  ('Sala de jantar'),
  ('Varanda'),
  ('Escritório'),
  ('Garagem'),
  ('Quintal'),
  ('Lavandaria'),
  ('Despensa'),
  ('Rua')
on conflict (nome) do nothing;
