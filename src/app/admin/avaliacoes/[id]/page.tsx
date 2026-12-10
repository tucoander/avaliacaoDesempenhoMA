"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { SECOES_INICIAIS_MOCK } from "@/lib/constants";
import type { Avaliacao, Secao, Pergunta } from "@/types/database";

interface RespostaFormatada {
  pergunta_id: string;
  pergunta_texto: string;
  pergunta_tipo: string;
  secao_titulo: string;
  valor: string;
  rotulo?: string;
}

export default function DetalhesAvaliacaoPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [avaliacao, setAvaliacao] = useState<Avaliacao | null>(null);
  const [secoesComRespostas, setSecoesComRespostas] = useState<{
    titulo: string;
    descricao?: string | null;
    perguntas: {
      texto: string;
      tipo: string;
      valor: string;
      rotulo: string;
    }[];
  }[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      carregarDetalhesAvaliacao();
    }
  }, [id]);

  const carregarDetalhesAvaliacao = async () => {
    setCarregando(true);
    setErro(null);

    try {
      if (!isSupabaseConfigured) {
        // Modo Local (localStorage)
        const salvas = localStorage.getItem("app_avaliacoes");
        const lista: (Avaliacao & { respostas?: Record<string, string> })[] = salvas ? JSON.parse(salvas) : [];
        const itemEncontrado = lista.find((item) => String(item.id) === String(id));

        if (!itemEncontrado) {
          setErro("Avaliação não encontrada no armazenamento local.");
          setCarregando(false);
          return;
        }

        setAvaliacao(itemEncontrado);

        // Carrega seções e perguntas
        let secoes: Secao[] = SECOES_INICIAIS_MOCK;
        const localSecoes = localStorage.getItem("app_secoes");
        const localPerguntas = localStorage.getItem("app_perguntas");
        if (localSecoes && localPerguntas) {
          try {
            const parsedSec: Secao[] = JSON.parse(localSecoes);
            const parsedPerg: Pergunta[] = JSON.parse(localPerguntas);
            secoes = parsedSec.map((s) => ({
              ...s,
              perguntas: parsedPerg.filter((p) => p.secao_id === s.id)
            }));
          } catch {
            secoes = SECOES_INICIAIS_MOCK;
          }
        }

        const mapaRespostas = itemEncontrado.respostas || {};
        const secoesMapeadas = secoes.map((s) => ({
          titulo: s.titulo,
          descricao: s.descricao,
          perguntas: (s.perguntas || []).map((p) => {
            const val = mapaRespostas[p.id] || "Não respondido";
            const rotulo = p.opcoes?.[val] || val;
            return {
              texto: p.texto,
              tipo: p.tipo,
              valor: val,
              rotulo: rotulo
            };
          })
        }));

        setSecoesComRespostas(secoesMapeadas);
        setCarregando(false);
        return;
      }

      // Modo Supabase
      const { data: avaliacaoData, error: avaliacaoError } = await supabase
        .from("avaliacoes")
        .select("*")
        .eq("id", id)
        .single();

      if (avaliacaoError || !avaliacaoData) {
        throw new Error(avaliacaoError?.message || "Avaliação não encontrada no banco de dados.");
      }

      setAvaliacao(avaliacaoData);

      // Buscar seções, perguntas e respostas
      const [secoesRes, perguntasRes, respostasRes] = await Promise.all([
        supabase.from("secoes").select("*").order("ordem", { ascending: true }),
        supabase.from("perguntas").select("*").order("ordem", { ascending: true }),
        supabase.from("respostas").select("*").eq("avaliacao_id", id)
      ]);

      const secoesData: Secao[] = secoesRes.data && secoesRes.data.length > 0 ? secoesRes.data : SECOES_INICIAIS_MOCK;
      const perguntasData: Pergunta[] = perguntasRes.data || [];
      const respostasData = respostasRes.data || [];

      // Mapeamento de respostas
      const mapaRespostas: Record<string, string> = {};
      respostasData.forEach((r: any) => {
        mapaRespostas[r.pergunta_id] = r.valor;
      });

      const secoesMapeadas = secoesData.map((s) => {
        const pergsDaSecao = perguntasData.length > 0
          ? perguntasData.filter((p) => p.secao_id === s.id)
          : (s.perguntas || []);

        return {
          titulo: s.titulo,
          descricao: s.descricao,
          perguntas: pergsDaSecao.map((p) => {
            const val = mapaRespostas[p.id] || "Não respondido";
            const rotulo = p.opcoes?.[val] || val;
            return {
              texto: p.texto,
              tipo: p.tipo,
              valor: val,
              rotulo: rotulo
            };
          })
        };
      });

      setSecoesComRespostas(secoesMapeadas);
    } catch (e: any) {
      console.error(e);
      setErro(e.message || "Erro ao carregar detalhes da avaliação.");
    } finally {
      setCarregando(false);
    }
  };

  const renderBadgeResposta = (tipo: string, valor: string, rotulo: string) => {
    if (tipo === "boolean") {
      const isSim = valor === "true" || valor === "Sim";
      return (
        <span
          className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
            isSim
              ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
              : "bg-rose-100 text-rose-800 border border-rose-200"
          }`}
        >
          {isSim ? "✓ " : "✕ "}
          {rotulo}
        </span>
      );
    }

    if (tipo === "rate_5") {
      const nota = parseInt(valor, 10);
      let cor = "bg-slate-100 text-slate-800 border-slate-200";
      if (nota >= 4) cor = "bg-emerald-50 text-emerald-800 border-emerald-300";
      else if (nota === 3) cor = "bg-amber-50 text-amber-800 border-amber-300";
      else if (nota > 0) cor = "bg-rose-50 text-rose-800 border-rose-300";

      return (
        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${cor}`}>
            {valor} / 5
          </span>
          <span className="text-xs text-slate-600 font-medium">{rotulo}</span>
        </div>
      );
    }

    if (tipo === "rate_3") {
      let cor = "bg-slate-100 text-slate-800 border-slate-200";
      if (valor === "3") cor = "bg-emerald-50 text-emerald-800 border-emerald-300";
      else if (valor === "2") cor = "bg-blue-50 text-blue-800 border-blue-300";
      else if (valor === "1") cor = "bg-amber-50 text-amber-800 border-amber-300";

      return (
        <span className={`px-3 py-1 rounded-full text-xs font-semibold border ${cor}`}>
          {rotulo}
        </span>
      );
    }

    return (
      <span className="px-3 py-1 bg-slate-100 text-slate-700 text-xs rounded-lg border border-slate-200 font-medium">
        {rotulo}
      </span>
    );
  };

  if (carregando) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-600 font-medium">Carregando avaliação...</p>
      </div>
    );
  }

  if (erro || !avaliacao) {
    return (
      <div className="max-w-2xl mx-auto p-6 bg-white rounded-xl border border-slate-200 shadow-sm text-center space-y-4">
        <div className="text-4xl">⚠️</div>
        <h2 className="text-xl font-bold text-slate-900">Não foi possível carregar a avaliação</h2>
        <p className="text-sm text-slate-500">{erro || "Registro não localizado."}</p>
        <div>
          <Link
            href="/admin/avaliacoes"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            ← Voltar para o Histórico
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 print:m-0 print:p-0 print:max-w-none">
      {/* Navegação Superior e Ações */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4 print:hidden">
        <Link
          href="/admin/avaliacoes"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-primary-600 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
          </svg>
          <span>Voltar para o Histórico</span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="px-4 py-2 bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-lg text-sm font-medium shadow-sm flex items-center gap-2 transition-colors"
            title="Imprimir ou Salvar em PDF"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>

      {/* Cartão de Identificação Principal */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-600">
              Ficha de Avaliação Individual
            </span>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
              {avaliacao.colaborador}
            </h1>
            <p className="text-sm text-slate-500">
              Setor: <strong className="text-slate-700">{avaliacao.setor}</strong>
            </p>
          </div>

          <div className="flex flex-wrap md:flex-col md:items-end gap-2 text-sm text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-200">
            <div>
              <span className="text-xs text-slate-400 block font-medium">Data da Avaliação</span>
              <strong className="text-slate-800">{avaliacao.data}</strong>
            </div>
            <div>
              <span className="text-xs text-slate-400 block font-medium">Avaliador / Gestor</span>
              <strong className="text-slate-800">{avaliacao.gestor}</strong>
            </div>
          </div>
        </div>

        {/* Resumo das Perguntas por Seção */}
        <div className="space-y-6 pt-2">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <span>📋</span>
            <span>Respostas do Questionário</span>
          </h2>

          {secoesComRespostas.map((secao, sIdx) => (
            <div key={sIdx} className="border border-slate-200 rounded-xl overflow-hidden shadow-xs">
              <div className="bg-slate-50 px-5 py-3 border-b border-slate-200">
                <h3 className="font-semibold text-slate-800 text-base">{secao.titulo}</h3>
                {secao.descricao && (
                  <p className="text-xs text-slate-500 mt-0.5">{secao.descricao}</p>
                )}
              </div>

              <div className="divide-y divide-slate-100 bg-white">
                {secao.perguntas.map((perg, pIdx) => (
                  <div
                    key={pIdx}
                    className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 transition-colors"
                  >
                    <div className="space-y-0.5 max-w-xl">
                      <span className="text-xs font-semibold text-slate-400 mr-2">
                        #{pIdx + 1}
                      </span>
                      <span className="text-sm font-medium text-slate-800">
                        {perg.texto}
                      </span>
                    </div>

                    <div className="shrink-0">
                      {renderBadgeResposta(perg.tipo, perg.valor, perg.rotulo)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Cartão de Feedbacks Qualitativos e Alinhamentos */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-6">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2 border-b border-slate-100 pb-3">
          <span>💬</span>
          <span>Feedbacks e Plano de Desenvolvimento</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Pontos Fortes */}
          <div className="bg-emerald-50/50 border border-emerald-100 rounded-xl p-4 space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
              <span>🌟</span> Pontos Fortes
            </h4>
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {avaliacao.pontos_fortes || "Nenhum ponto forte registrado."}
            </p>
          </div>

          {/* Oportunidades de Melhoria */}
          <div className="bg-amber-50/50 border border-amber-100 rounded-xl p-4 space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 flex items-center gap-1.5">
              <span>🎯</span> Oportunidades de Melhoria
            </h4>
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {avaliacao.oportunidades || "Nenhuma oportunidade registrada."}
            </p>
          </div>
        </div>

        {/* PDI */}
        <div className="bg-blue-50/40 border border-blue-100 rounded-xl p-4 space-y-1.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800 flex items-center gap-1.5">
            <span>🚀</span> Plano de Desenvolvimento Individual (PDI)
          </h4>
          <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
            {avaliacao.plano_desenvolvimento || "Nenhum plano de ação definido."}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
          {/* Comentários do Gestor */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Comentários do Gestor
            </h4>
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {avaliacao.comentarios_gestor || "Sem comentários adicionais."}
            </p>
          </div>

          {/* Comentários do Colaborador */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-1.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Comentários do Colaborador
            </h4>
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
              {avaliacao.comentarios_colaborador || "Sem comentários adicionais."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
