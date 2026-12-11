-- 1. Habilitar extensão de UUID se ainda não estiver habilitada
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Tabela de Modelos de Avaliação (Versões de Formulários)
CREATE TABLE IF NOT EXISTS public.modelos_avaliacao (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome TEXT NOT NULL,
    descricao TEXT,
    ativo BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Tabela de Seções (vinculada a um modelo específico)
CREATE TABLE IF NOT EXISTS public.secoes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    modelo_id UUID NOT NULL REFERENCES public.modelos_avaliacao(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    descricao TEXT,
    ordem INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Tabela de Perguntas
-- tipo: 'boolean', 'rate_5', 'rate_3'
-- opcoes: JSONB contendo os rótulos de cada opção
CREATE TABLE IF NOT EXISTS public.perguntas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    secao_id UUID NOT NULL REFERENCES public.secoes(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    tipo TEXT NOT NULL CHECK (tipo IN ('boolean', 'rate_5', 'rate_3')),
    opcoes JSONB NOT NULL DEFAULT '{}'::jsonb,
    ordem INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Tabela de Avaliações
CREATE TABLE IF NOT EXISTS public.avaliacoes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    modelo_id UUID REFERENCES public.modelos_avaliacao(id) ON DELETE RESTRICT,
    gestor TEXT NOT NULL,
    colaborador TEXT NOT NULL,
    setor TEXT NOT NULL,
    data DATE NOT NULL DEFAULT CURRENT_DATE,
    pontos_fortes TEXT,
    oportunidades TEXT,
    plano_desenvolvimento TEXT,
    comentarios_gestor TEXT,
    comentarios_colaborador TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Tabela de Respostas Individuais
CREATE TABLE IF NOT EXISTS public.respostas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    avaliacao_id UUID NOT NULL REFERENCES public.avaliacoes(id) ON DELETE CASCADE,
    pergunta_id UUID NOT NULL REFERENCES public.perguntas(id) ON DELETE RESTRICT,
    valor TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Concessão de Permissões para a API (anon e authenticated)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO anon, authenticated;

-- 8. Configuração de RLS (Row Level Security)
ALTER TABLE public.modelos_avaliacao ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.secoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.perguntas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avaliacoes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.respostas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Acesso total a modelos_avaliacao" ON public.modelos_avaliacao;
CREATE POLICY "Acesso total a modelos_avaliacao" ON public.modelos_avaliacao FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso total a secoes" ON public.secoes;
CREATE POLICY "Acesso total a secoes" ON public.secoes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso total a perguntas" ON public.perguntas;
CREATE POLICY "Acesso total a perguntas" ON public.perguntas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso total a avaliacoes" ON public.avaliacoes;
CREATE POLICY "Acesso total a avaliacoes" ON public.avaliacoes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Acesso total a respostas" ON public.respostas;
CREATE POLICY "Acesso total a respostas" ON public.respostas FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 9. Carga inicial (Seed) de Exemplo
INSERT INTO public.modelos_avaliacao (id, nome, descricao, ativo) VALUES
('00000000-0000-0000-0000-000000000001', 'Avaliação Padrão', 'Modelo principal de avaliação de desempenho por competências', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.secoes (id, modelo_id, titulo, descricao, ordem) VALUES
('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000001', 'Competências Técnicas', 'Avalie os conhecimentos específicos e qualidade das entregas.', 1),
('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000001', 'Competências Comportamentais', 'Avalie a comunicação, relacionamento interpessoal e postura.', 2)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.perguntas (secao_id, texto, tipo, opcoes, ordem) VALUES
('11111111-1111-1111-1111-111111111111', 'Domínio técnico nas tarefas da função', 'rate_5', '{"1": "Péssimo", "2": "Ruim", "3": "Regular", "4": "Bom", "5": "Ótimo"}', 1),
('11111111-1111-1111-1111-111111111111', 'Cumpre os prazos acordados?', 'boolean', '{"true": "Sim", "false": "Não"}', 2),
('22222222-2222-2222-2222-222222222222', 'Trabalho em equipe e cooperação', 'rate_3', '{"1": "Abaixo do Esperado", "2": "Atende ao Esperado", "3": "Supera o Esperado"}', 1)
ON CONFLICT DO NOTHING;
