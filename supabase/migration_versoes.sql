-- Script de Migração: Versionamento de Formulários e Modelos de Avaliação
-- Execute este script no SQL Editor do seu projeto Supabase se você já tiver tabelas criadas.

-- 1. Criar tabela de Modelos de Avaliação
CREATE TABLE IF NOT EXISTS public.modelos_avaliacao (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    nome TEXT NOT NULL,
    descricao TEXT,
    ativo BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Permissões e RLS para modelos_avaliacao
GRANT ALL ON public.modelos_avaliacao TO anon, authenticated;
ALTER TABLE public.modelos_avaliacao ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Acesso total a modelos_avaliacao" ON public.modelos_avaliacao;
CREATE POLICY "Acesso total a modelos_avaliacao" ON public.modelos_avaliacao FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- 2. Garantir que existe pelo menos um modelo padrão
DO $$
DECLARE
    v_modelo_id UUID;
BEGIN
    IF NOT EXISTS (SELECT 1 FROM public.modelos_avaliacao LIMIT 1) THEN
        INSERT INTO public.modelos_avaliacao (id, nome, descricao, ativo)
        VALUES ('00000000-0000-0000-0000-000000000001', 'Avaliação Padrão', 'Modelo principal de avaliação de desempenho', true)
        RETURNING id INTO v_modelo_id;
    ELSE
        SELECT id INTO v_modelo_id FROM public.modelos_avaliacao ORDER BY created_at ASC LIMIT 1;
    END IF;

    -- 3. Adicionar coluna modelo_id em secoes se não existir
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'secoes' AND column_name = 'modelo_id'
    ) THEN
        ALTER TABLE public.secoes ADD COLUMN modelo_id UUID REFERENCES public.modelos_avaliacao(id) ON DELETE CASCADE;
        UPDATE public.secoes SET modelo_id = v_modelo_id WHERE modelo_id IS NULL;
        ALTER TABLE public.secoes ALTER COLUMN modelo_id SET NOT NULL;
    END IF;

    -- 4. Adicionar coluna modelo_id em avaliacoes se não existir
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' AND table_name = 'avaliacoes' AND column_name = 'modelo_id'
    ) THEN
        ALTER TABLE public.avaliacoes ADD COLUMN modelo_id UUID REFERENCES public.modelos_avaliacao(id) ON DELETE RESTRICT;
        UPDATE public.avaliacoes SET modelo_id = v_modelo_id WHERE modelo_id IS NULL;
    END IF;
END $$;
