UPDATE "categoria_civil"
SET "ativo" = false
WHERE lower("nome") IN (
  'alvenaria e pintura', 'climatização', 'cobertura',
  'esquadrias e vidros', 'infiltração', 'outros'
);

UPDATE "categoria_civil"
SET "significado" = 'Fixação de suportes, prateleiras, dispensadores, saboneteiras, espelhos e acessórios fixos.'
WHERE lower("nome") = 'artefatos';
