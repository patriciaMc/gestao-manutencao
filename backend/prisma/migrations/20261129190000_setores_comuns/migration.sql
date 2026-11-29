-- O cadastro de setores do Patrimônio é compartilhado com a Manutenção.
CREATE FUNCTION cadastrar_setores_comuns(unidade TEXT) RETURNS void
LANGUAGE SQL AS $$
  INSERT INTO "setor" ("id", "unidade_id", "nome")
  SELECT gen_random_uuid()::text, unidade, nome
  FROM (VALUES
    ('Banheiro feminino'), ('Banheiro masculino'),
    ('Banheiro PCD feminino'), ('Banheiro PCD masculino'),
    ('Sanitário'), ('Sanitário feminino'), ('Sanitário masculino'),
    ('Vestiário feminino'), ('Vestiário masculino'),
    ('Vestiário feminino de funcionários'), ('Vestiário masculino de funcionários'),
    ('Corredor'), ('Área externa'), ('Fachada'), ('Fundos'), ('Lateral')
  ) AS padrao(nome)
  WHERE NOT EXISTS (
    SELECT 1 FROM "setor" s
    WHERE s."unidade_id" = unidade AND lower(btrim(s."nome")) = lower(padrao.nome)
  )
  ON CONFLICT ("unidade_id", "nome") DO NOTHING;
$$;

CREATE FUNCTION cadastrar_setores_comuns_nova_unidade() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM cadastrar_setores_comuns(NEW."id");
  RETURN NEW;
END;
$$;

CREATE TRIGGER unidade_setores_comuns
AFTER INSERT ON "unidade"
FOR EACH ROW EXECUTE FUNCTION cadastrar_setores_comuns_nova_unidade();

SELECT cadastrar_setores_comuns("id") FROM "unidade";
