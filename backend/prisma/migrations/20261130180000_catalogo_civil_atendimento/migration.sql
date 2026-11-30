ALTER TABLE "categoria_civil" ADD COLUMN "significado" TEXT;

WITH catalogo(posicao, nome, significado) AS (
  VALUES
    (1, 'Elétrica', 'Tomadas, interruptores, iluminação, circuitos elétricos, disjuntores e instalações elétricas prediais.'),
    (2, 'Hidráulica', 'Tubulações de água, torneiras, registros, vazamentos na rede de abastecimento e pontos de água.'),
    (3, 'Civil / Estrutural', 'Avaliação e reparos em elementos construtivos e estruturais, com responsabilidade técnica quando exigida.'),
    (4, 'Cobertura', NULL),
    (5, 'Marcenaria', 'Fabricação, instalação, ajuste e reparo de armários, balcões, bancadas, gavetas, prateleiras e móveis planejados ou fixos.'),
    (6, 'Pintura', 'Pintura interna e externa, recuperação de superfícies e acabamento.'),
    (7, 'Artefatos', 'Instalação, fixação e reparo de suportes, prateleiras, dispensadores, saboneteiras, espelhos e acessórios fixos.'),
    (8, 'Acesso / Segurança', 'Manutenção de fechaduras, cadeados, portões, grades e dispositivos físicos de controle de acesso.'),
    (9, 'Área Externa', 'Reparos em calçadas, passeios, pátios, muros, cercamentos e estruturas externas.'),
    (10, 'Rede / Tecnologia', 'Infraestrutura física de redes de dados, incluindo eletrodutos, canaletas, caixas de passagem e suportes, sem configuração de sistemas de TI.'),
    (11, 'Outros', 'Serviços não enquadrados nas categorias existentes, mediante descrição detalhada e avaliação da Manutenção Civil.'),
    (12, 'Hidrossanitária', 'Vasos sanitários, pias, sifões, ralos, esgoto, caixas de inspeção e sistemas de drenagem sanitária.'),
    (13, 'Climatização (Infraestrutura)', 'Infraestrutura predial relacionada à instalação de ar-condicionado, drenos, suportes e adequações.'),
    (14, 'Alvenaria', 'Paredes, reboco, fissuras, reparos em estruturas não portantes e adequações físicas.'),
    (15, 'Pisos e revestimentos', 'Pisos, azulejos, rodapés, revestimentos e piso tátil.'),
    (16, 'Cobertura e impermeabilização', 'Reparos em telhados, impermeabilização e correção de infiltrações na cobertura. Não inclui serviços em calhas.'),
    (17, 'Esquadrias e vidraçaria', 'Portas, janelas, fechaduras, dobradiças, vidros e ferragens.'),
    (18, 'Carpintaria e marcenaria', 'Reparos e adequações em elementos fixos de madeira.'),
    (19, 'Serralheria', 'Fabricação, instalação e reparos em grades, portões, corrimãos, estruturas metálicas, suportes e serviços de soldagem.'),
    (20, 'Acessibilidade', 'Rampas, barras de apoio, corrimãos, adequações de circulação e acessibilidade predial.'),
    (21, 'Adequação de ambientes', 'Alterações de layout, divisórias, adaptações de salas e reorganização física dos espaços.'),
    (22, 'Manutenção preventiva predial', 'Inspeções, revisões e serviços preventivos programados.'),
    (23, 'Serviços gerais de manutenção civil', 'Pequenos reparos e serviços prediais não enquadrados nas demais categorias, mediante avaliação da Manutenção Civil.'),
    (24, 'Carpintaria', 'Construção, instalação e reparo de estruturas de madeira, batentes, portas, divisórias e elementos construtivos.'),
    (25, 'Calhas / Drenagem Pluvial', 'Correção de entupimentos, vazamentos e problemas de drenagem pluvial nas calhas e tubulações de escoamento da água da chuva. Serviço de outra empresa.'),
    (26, 'Cobertura / Telhados', 'Inspeção e reparos em telhados, substituição de telhas danificadas e correção de infiltrações na cobertura. Não inclui calhas.'),
    (27, 'Jardinagem / Poda de Pequeno Porte', 'Manutenção de canteiros, retirada de vegetação rasteira e poda de pequenos arbustos e árvores de até 1 metro de altura.'),
    (28, 'Rede de Esgoto Sanitário — Cozinhas e Banheiros', 'Rede de Esgoto Sanitário — Cozinhas e Banheiros'),
    (29, 'Drenagem Pluvial', 'Drenagem Pluvial'),
    (30, 'Instalação de Exaustores', 'Instalação de Exaustores'),
    (31, 'Rede de Gases Medicinais', 'Rede de Gases Medicinais'),
    (32, 'Caçambas e Entulho', 'Remoção de entulho e utilização de caçambas para resíduos de obras e manutenção.'),
    (33, 'Calhas', 'Manutenção, limpeza, reparo e substituição de calhas de cobertura.'),
    (34, 'Forros e Gesso', 'Manutenção e recuperação de forros, placas e elementos de gesso.'),
    (35, 'Portas e Fechaduras', 'Manutenção de portas, fechaduras, dobradiças e acessórios de fechamento.')
), ordem_atual AS (
  SELECT COALESCE(MAX("ordem"), 0) AS ultima FROM "categoria_civil"
), atualizar_existentes AS (
  UPDATE "categoria_civil" AS destino
  SET "significado" = origem.significado
  FROM catalogo AS origem
  WHERE lower(destino."nome") = lower(origem.nome) AND destino."significado" IS NULL
)
INSERT INTO "categoria_civil" ("id", "nome", "significado", "ordem")
SELECT gen_random_uuid()::text, origem.nome, origem.significado, ordem_atual.ultima + origem.posicao
FROM catalogo AS origem CROSS JOIN ordem_atual
WHERE NOT EXISTS (
  SELECT 1 FROM "categoria_civil" existente WHERE lower(existente."nome") = lower(origem.nome)
);
