"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { exportarAvaliacoesParaExcel } from "@/lib/exportExcel";
import { MODELOS_INICIAIS_MOCK } from "@/lib/constants";
import type { Avaliacao, ModeloAvaliacao } from "@/types/database";

export default function AdminAvaliacoesPage() {
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [modelos, setModelos] = useState<ModeloAvaliacao[]>([]);
  const [filtroModelo, setFiltroModelo] = useState<string>("todos");
  const [carregando, setCarregando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [mensagemExportacao, setMensagemExportacao] = useState<{
    tipo: "sucesso" | "erro";
    texto: string;
  } | null>(null);

  useEffect(() => {
    carregarDados();
  }, []);

  const carregarDados = async () => {
    setCarregando(true);

    if (!isSupabaseConfigured) {
      const salvas = localStorage.getItem("app_avaliacoes");
      const storedModelos = localStorage.getItem("app_modelos");

      const mods: ModeloAvaliacao[] = storedModelos ? JSON.parse(storedModelos) : MODELOS_INICIAIS_MOCK;
      const avs: Avaliacao[] = salvas ? JSON.parse(salvas) : [];

      const mapModelos = new Map(mods.map((m) => [m.id, m]));
      const avsComModelo = avs.map((a) => ({
        ...a,
        modelo: a.modelo_id ? mapModelos.get(a.modelo_id) : undefined
      }));

      setModelos(mods);
      setAvaliacoes(avsComModelo);
      setCarregando(false);
      return;
    }

    try {
      const [resModelos, resAvaliacoes] = await Promise.all([
        supabase.from("modelos_avaliacao").select("*").order("created_at", { ascending: true }),
        supabase.from("avaliacoes").select("*, modelos_avaliacao(*)").order("created_at", { ascending: false })
      ]);

      const mods = resModelos.data || [];
      setModelos(mods);

      if (resAvaliacoes.error) {
        console.warn("Erro ao buscar avaliações no Supabase:", resAvaliacoes.error);
      } else {
        const dadosFormatados = (resAvaliacoes.data || []).map((item: any) => ({
          ...item,
          modelo: item.modelos_avaliacao || undefined
        }));
        setAvaliacoes(dadosFormatados);
      }
    } catch (e: any) {
      console.error(e);
    } finally {
      setCarregando(false);
    }
  };

  const lidarComExportacao = async () => {
    try {
      setExportando(true);
      setMensagemExportacao(null);
      await exportarAvaliacoesParaExcel();
      setMensagemExportacao({
        tipo: "sucesso",
        texto: "Planilha Excel gerada e baixada com sucesso!"
      });
      setTimeout(() => setMensagemExportacao(null), 4000);
    } catch (e: any) {
      console.error(e);
      setMensagemExportacao({
        tipo: "erro",
        texto: e.message || "Erro ao exportar planilha Excel."
      });
    } finally {
      setExportando(false);
    }
  };

  const avaliacoesFiltradas = useMemo(() => {
    if (filtroModelo === "todos") return avaliacoes;
    return avaliacoes.filter((a) => a.modelo_id === filtroModelo);
  }, [avaliacoes, filtroModelo]);

  return (
    <div className="space-y-6">
      {/* Banner Informativo se o Supabase não estiver conectado */}
      {!isSupabaseConfigured && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div>
            <p className="font-semibold flex items-center gap-1.5">
              <span>⚠️</span> Supabase não conectado (Modo Demonstração Local Ativo)
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              Exibindo avaliações salvas localmente neste navegador.
            </p>
          </div>
          <a
            href="https://supabase.com"
            target="_blank"
            rel="noreferrer"
            className="text-xs bg-amber-600 hover:bg-amber-700 text-white font-medium px-3 py-1.5 rounded-lg whitespace-nowrap transition-colors"
          >
            Conectar Supabase
          </a>
        </div>
      )}

      {/* Alerta de Feedback da Exportação */}
      {mensagemExportacao && (
        <div
          className={`p-4 rounded-xl text-sm flex items-center justify-between shadow-sm transition-all ${
            mensagemExportacao.tipo === "sucesso"
              ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
              : "bg-red-50 border border-red-200 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2">
            <span>{mensagemExportacao.tipo === "sucesso" ? "✅" : "⚠️"}</span>
            <span>{mensagemExportacao.texto}</span>
          </div>
          <button
            onClick={() => setMensagemExportacao(null)}
            className="text-xs font-semibold hover:opacity-75"
          >
            Fechar
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Histórico de Avaliações</h1>
          <p className="text-sm text-slate-500 mt-1">
            Consulte as avaliações de desempenho realizadas por tipo e versão de formulário.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {modelos.length > 1 && (
            <select
              value={filtroModelo}
              onChange={(e) => setFiltroModelo(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-primary-500 shadow-sm"
            >
              <option value="todos">Todos os Modelos ({avaliacoes.length})</option>
              {modelos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={lidarComExportacao}
            disabled={exportando || avaliacoes.length === 0}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-sm"
            title={avaliacoes.length === 0 ? "Nenhuma avaliação disponível para exportar" : "Exportar todas as avaliações para Excel (.xlsx)"}
          >
            {exportando ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Exportando...</span>
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span>Exportar para Excel</span>
              </>
            )}
          </button>

          <Link
            href="/"
            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            + Nova Avaliação
          </Link>
        </div>
      </div>

      {carregando ? (
        <div className="text-sm text-slate-500">Carregando histórico...</div>
      ) : avaliacoesFiltradas.length === 0 ? (
        <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-sm">
          Nenhuma avaliação encontrada{filtroModelo !== "todos" ? " para este modelo selecionado" : ""}. Realize uma avaliação na página inicial para vê-la listada aqui.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500">
                <tr>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3">Modelo / Tipo</th>
                  <th className="px-4 py-3">Colaborador</th>
                  <th className="px-4 py-3">Gestor</th>
                  <th className="px-4 py-3">Setor</th>
                  <th className="px-4 py-3">Pontos Fortes</th>
                  <th className="px-4 py-3">Oportunidades</th>
                  <th className="px-4 py-3 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {avaliacoesFiltradas.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                      {item.data}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-xs bg-primary-50 text-primary-700 font-semibold border border-primary-200">
                        {item.modelo?.nome || "Avaliação Padrão"}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-semibold text-primary-600 whitespace-nowrap">
                      {item.colaborador}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{item.gestor}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-700 border border-slate-200">
                        {item.setor}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate" title={item.pontos_fortes || ""}>
                      {item.pontos_fortes || "-"}
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate" title={item.oportunidades || ""}>
                      {item.oportunidades || "-"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <Link
                        href={`/admin/avaliacoes/${item.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary-50 text-primary-700 hover:bg-primary-100 transition-colors border border-primary-200"
                      >
                        <span>Ver Avaliação</span>
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                        </svg>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
