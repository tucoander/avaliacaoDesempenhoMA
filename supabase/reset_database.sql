-- ⚠️ AVISO: ESTE SCRIPT APAGARÁ TODOS OS DADOS DA APLICAÇÃO ⚠️
-- Use este script apenas para resetar o ambiente antes de entregar para o cliente final.

-- 1. Desabilitar restrições de chaves estrangeiras temporariamente
SET session_replication_role = 'replica';

-- 2. Limpar (Truncate) todas as tabelas em cascata
TRUNCATE TABLE public.respostas CASCADE;
TRUNCATE TABLE public.avaliacoes CASCADE;
TRUNCATE TABLE public.perguntas CASCADE;
TRUNCATE TABLE public.secoes CASCADE;
TRUNCATE TABLE public.modelos_avaliacao CASCADE;

-- 3. Restaurar restrições de chaves estrangeiras
SET session_replication_role = 'origin';

-- 4. Inserir carga inicial obrigatória (Modelo e Seções Padrão)
INSERT INTO public.modelos_avaliacao (id, nome, descricao, ativo) VALUES
('00000000-0000-0000-0000-000000000001', 'Avaliação Padrão', 'Modelo principal de avaliação de desempenho por competências', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.secoes (id, modelo_id, titulo, descricao, ordem) VALUES
('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Competências Técnicas', 'Avalie os conhecimentos específicos e qualidade das entregas.', 1),
('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'Competências Comportamentais', 'Avalie a comunicação, relacionamento interpessoal e postura.', 2)
ON CONFLICT (id) DO NOTHING;

-- Opcional: Inserir perguntas de exemplo
INSERT INTO public.perguntas (secao_id, texto, tipo, opcoes, ordem) VALUES
('11111111-1111-1111-1111-111111111111', 'Domínio técnico nas tarefas da função', 'rate_5', '{"1": "Péssimo", "2": "Ruim", "3": "Regular", "4": "Bom", "5": "Ótimo"}', 1),
('11111111-1111-1111-1111-111111111111', 'Cumpre os prazos acordados?', 'boolean', '{"true": "Sim", "false": "Não"}', 2),
('22222222-2222-2222-2222-222222222222', 'Trabalho em equipe e cooperação', 'rate_3', '{"1": "Abaixo do Esperado", "2": "Atende ao Esperado", "3": "Supera o Esperado"}', 1)
ON CONFLICT DO NOTHING;
