"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { SETORES_PADRAO, SECOES_INICIAIS_MOCK, MODELOS_INICIAIS_MOCK } from "@/lib/constants";
import { exportarAvaliacoesParaExcel } from "@/lib/exportExcel";
import type { Avaliacao, Secao, Pergunta, Resposta, ModeloAvaliacao } from "@/types/database";

// Paleta de cores para gráficos
const COLORS_PALETTE = [
  "#5A2D91", // primary-600
  "#8b5cf6", // violet-500
  "#3b82f6", // blue-500
  "#10b981", // emerald-500
  "#f59e0b", // amber-500
  "#ec4899", // pink-500
  "#06b6d4", // cyan-500
  "#6366f1", // indigo-500
];

const COLORS_RATINGS: Record<string, string> = {
  "1": "#f43f5e", // Rose
  "2": "#fb923c", // Orange
  "3": "#facc15", // Yellow
  "4": "#60a5fa", // Blue
  "5": "#34d399", // Emerald
  "true": "#10b981", // Emerald (Sim)
  "false": "#ef4444", // Red (Não)
  "Sim": "#10b981",
  "Não": "#ef4444"
};

export default function AdminDashboardPage() {
  const [mounted, setMounted] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [exportando, setExportando] = useState(false);
  const [mensagemExportacao, setMensagemExportacao] = useState<string | null>(null);

  // Dados brutos
  const [modelos, setModelos] = useState<ModeloAvaliacao[]>([]);
  const [avaliacoes, setAvaliacoes] = useState<Avaliacao[]>([]);
  const [secoes, setSecoes] = useState<Secao[]>([]);
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);
  const [mapRespostas, setMapRespostas] = useState<Record<string, Record<string, string>>>({});

  // Filtros
  const [filtroModelo, setFiltroModelo] = useState<string>("todos");
  const [filtroSetor, setFiltroSetor] = useState<string>("todos");
  const [filtroGestor, setFiltroGestor] = useState<string>("todos");
  const [filtroPeriodo, setFiltroPeriodo] = useState<string>("todos");
  const [perguntaSelecionadaId, setPerguntaSelecionadaId] = useState<string>("");

  useEffect(() => {
    setMounted(true);
    carregarDados();
  }, []);

  const carregarDados = async () => {
    setCarregando(true);

    try {
      if (!isSupabaseConfigured) {
        // Modo Local (localStorage)
        const localModelos = localStorage.getItem("app_modelos");
        const localSecoes = localStorage.getItem("app_secoes");
        const localPerguntas = localStorage.getItem("app_perguntas");
        const localAvaliacoes = localStorage.getItem("app_avaliacoes");

        let sec: Secao[] = [];
        let perg: Pergunta[] = [];

        if (localSecoes && localPerguntas) {
          try {
            sec = JSON.parse(localSecoes);
            perg = JSON.parse(localPerguntas);
          } catch {
            sec = SECOES_INICIAIS_MOCK;
            perg = SECOES_INICIAIS_MOCK.flatMap((s) => s.perguntas || []);
          }
        } else {
          sec = SECOES_INICIAIS_MOCK;
          perg = SECOES_INICIAIS_MOCK.flatMap((s) => s.perguntas || []);
        }

        const mods: ModeloAvaliacao[] = localModelos ? JSON.parse(localModelos) : MODELOS_INICIAIS_MOCK;
        const avsRaw: (Avaliacao & { respostas?: Record<string, string> })[] = localAvaliacoes
          ? JSON.parse(localAvaliacoes)
          : [];

        const respostasMap: Record<string, Record<string, string>> = {};
        avsRaw.forEach((av) => {
          if (av.id && av.respostas) {
            respostasMap[av.id] = av.respostas;
          }
        });

        setModelos(mods);
        setSecoes(sec);
        setPerguntas(perg);
        setAvaliacoes(avsRaw);
        setMapRespostas(respostasMap);

        if (perg.length > 0) {
          setPerguntaSelecionadaId(perg[0].id);
        }
        return;
      }

      // Modo Supabase
      const [modelosRes, secoesRes, perguntasRes, avaliacoesRes, respostasRes] = await Promise.all([
        supabase.from("modelos_avaliacao").select("*").order("created_at", { ascending: true }),
        supabase.from("secoes").select("*").order("ordem", { ascending: true }),
        supabase.from("perguntas").select("*").order("ordem", { ascending: true }),
        supabase.from("avaliacoes").select("*").order("data", { ascending: false }),
        supabase.from("respostas").select("*")
      ]);

      const mods = modelosRes.data || [];
      const sec = secoesRes.data && secoesRes.data.length > 0 ? secoesRes.data : SECOES_INICIAIS_MOCK;
      const perg = perguntasRes.data && perguntasRes.data.length > 0
        ? perguntasRes.data
        : SECOES_INICIAIS_MOCK.flatMap((s) => s.perguntas || []);
      const avs = avaliacoesRes.data || [];
      const resps: Resposta[] = respostasRes.data || [];

      const respostasMap: Record<string, Record<string, string>> = {};
      resps.forEach((r) => {
        if (!r.avaliacao_id) return;
        if (!respostasMap[r.avaliacao_id]) {
          respostasMap[r.avaliacao_id] = {};
        }
        respostasMap[r.avaliacao_id][r.pergunta_id] = r.valor;
      });

      setModelos(mods);
      setSecoes(sec);
      setPerguntas(perg);
      setAvaliacoes(avs);
      setMapRespostas(respostasMap);

      if (perg.length > 0) {
        setPerguntaSelecionadaId(perg[0].id);
      }
    } catch (err) {
      console.error("Erro ao carregar dados do dashboard:", err);
    } finally {
      setCarregando(false);
    }
  };

  const lidarComExportacao = async () => {
    try {
      setExportando(true);
      await exportarAvaliacoesParaExcel();
      setMensagemExportacao("Planilha exportada com sucesso!");
      setTimeout(() => setMensagemExportacao(null), 4000);
    } catch (e: any) {
      alert(e.message || "Erro ao exportar dados.");
    } finally {
      setExportando(false);
    }
  };

  // Listas para os filtros dinâmicos
  const opcoesSetores = useMemo(() => {
    const setoresDosDados = avaliacoes.map((a) => a.setor).filter(Boolean);
    const todosSetores = Array.from(new Set([...SETORES_PADRAO, ...setoresDosDados]));
    return todosSetores.sort();
  }, [avaliacoes]);

  const opcoesGestores = useMemo(() => {
    const gestores = avaliacoes.map((a) => a.gestor).filter(Boolean);
    return Array.from(new Set(gestores)).sort();
  }, [avaliacoes]);

  // Avaliações Filtradas
  const avaliacoesFiltradas = useMemo(() => {
    const hoje = new Date();
    return avaliacoes.filter((av) => {
      // Filtro Modelo
      if (filtroModelo !== "todos" && av.modelo_id !== filtroModelo) return false;

      // Filtro Setor
      if (filtroSetor !== "todos" && av.setor !== filtroSetor) return false;

      // Filtro Gestor
      if (filtroGestor !== "todos" && av.gestor !== filtroGestor) return false;

      // Filtro Período
      if (filtroPeriodo !== "todos" && av.data) {
        const dataAv = new Date(av.data);
        if (isNaN(dataAv.getTime())) return true;

        if (filtroPeriodo === "30d") {
          const limite = new Date(hoje);
          limite.setDate(limite.getDate() - 30);
          if (dataAv < limite) return false;
        } else if (filtroPeriodo === "90d") {
          const limite = new Date(hoje);
          limite.setDate(limite.getDate() - 90);
          if (dataAv < limite) return false;
        } else if (filtroPeriodo === "ano") {
          if (dataAv.getFullYear() !== hoje.getFullYear()) return false;
        }
      }

      return true;
    });
  }, [avaliacoes, filtroModelo, filtroSetor, filtroGestor, filtroPeriodo]);

  // Função auxiliar para normalizar nota para escala de 1 a 5
  const normalizarNotaPara5 = (tipo: string, valor: string): number | null => {
    if (tipo === "rate_5") {
      const n = parseFloat(valor);
      return !isNaN(n) && n >= 1 && n <= 5 ? n : null;
    }
    if (tipo === "rate_3") {
      const n = parseFloat(valor);
      if (n === 1) return 1.67;
      if (n === 2) return 3.33;
      if (n === 3) return 5.0;
      return null;
    }
    return null;
  };

  // KPIs
  const kpis = useMemo(() => {
    const total = avaliacoesFiltradas.length;
    const colaboradoresUnicos = new Set(
      avaliacoesFiltradas.map((a) => (a.colaborador || "").toLowerCase().trim()).filter(Boolean)
    ).size;
    const setoresAtivos = new Set(
      avaliacoesFiltradas.map((a) => a.setor).filter(Boolean)
    ).size;

    let somaNotas = 0;
    let qtdNotas = 0;
    let totalBoolean = 0;
    let simBoolean = 0;

    const perguntaMap = new Map(perguntas.map((p) => [p.id, p]));

    avaliacoesFiltradas.forEach((av) => {
      const resps = av.id ? mapRespostas[av.id] : undefined;
      if (!resps) return;

      Object.entries(resps).forEach(([pId, val]) => {
        const perg = perguntaMap.get(pId);
        if (!perg) return;

        if (perg.tipo === "rate_5" || perg.tipo === "rate_3") {
          const nota = normalizarNotaPara5(perg.tipo, val);
          if (nota !== null) {
            somaNotas += nota;
            qtdNotas += 1;
          }
        } else if (perg.tipo === "boolean") {
          totalBoolean += 1;
          if (val === "true" || val === "Sim") {
            simBoolean += 1;
          }
        }
      });
    });

    const mediaGeral = qtdNotas > 0 ? (somaNotas / qtdNotas).toFixed(2) : "-";
    const taxaPositividade = totalBoolean > 0
      ? `${Math.round((simBoolean / totalBoolean) * 100)}%`
      : "-";

    return {
      total,
      colaboradoresUnicos,
      setoresAtivos,
      mediaGeral,
      taxaPositividade,
      qtdNotas
    };
  }, [avaliacoesFiltradas, perguntas, mapRespostas]);

  // Gráfico 1: Desempenho Médio por Setor
  const dadosGraficoSetor = useMemo(() => {
    const agrupado: Record<string, { soma: number; count: number; totalAvaliacoes: number }> = {};
    const perguntaMap = new Map(perguntas.map((p) => [p.id, p]));

    avaliacoesFiltradas.forEach((av) => {
      const setor = av.setor || "Não informado";
      if (!agrupado[setor]) {
        agrupado[setor] = { soma: 0, count: 0, totalAvaliacoes: 0 };
      }
      agrupado[setor].totalAvaliacoes += 1;

      const resps = av.id ? mapRespostas[av.id] : undefined;
      if (!resps) return;

      Object.entries(resps).forEach(([pId, val]) => {
        const perg = perguntaMap.get(pId);
        if (!perg) return;
        const nota = normalizarNotaPara5(perg.tipo, val);
        if (nota !== null) {
          agrupado[setor].soma += nota;
          agrupado[setor].count += 1;
        }
      });
    });

    return Object.entries(agrupado).map(([setor, info]) => {
      const media = info.count > 0 ? Number((info.soma / info.count).toFixed(2)) : 0;
      return {
        setor,
        media,
        avaliacoes: info.totalAvaliacoes
      };
    }).sort((a, b) => b.media - a.media);
  }, [avaliacoesFiltradas, perguntas, mapRespostas]);

  // Gráfico 2: Desempenho por Seção / Competência
  const dadosGraficoSecao = useMemo(() => {
    const secaoMap = new Map(secoes.map((s) => [s.id, s.titulo]));
    const agrupado: Record<string, { soma: number; count: number }> = {};
    const perguntaSecaoMap = new Map(perguntas.map((p) => [p.id, p]));

    avaliacoesFiltradas.forEach((av) => {
      const resps = av.id ? mapRespostas[av.id] : undefined;
      if (!resps) return;

      Object.entries(resps).forEach(([pId, val]) => {
        const perg = perguntaSecaoMap.get(pId);
        if (!perg) return;

        const secaoTitulo = secaoMap.get(perg.secao_id) || "Competências Gerais";
        if (!agrupado[secaoTitulo]) {
          agrupado[secaoTitulo] = { soma: 0, count: 0 };
        }

        const nota = normalizarNotaPara5(perg.tipo, val);
        if (nota !== null) {
          agrupado[secaoTitulo].soma += nota;
          agrupado[secaoTitulo].count += 1;
        }
      });
    });

    return Object.entries(agrupado).map(([titulo, info]) => ({
      secao: titulo,
      media: info.count > 0 ? Number((info.soma / info.count).toFixed(2)) : 0
    }));
  }, [avaliacoesFiltradas, secoes, perguntas, mapRespostas]);

  // Gráfico 3: Distribuição da Pergunta Selecionada
  const perguntaSelecionada = useMemo(() => {
    return perguntas.find((p) => p.id === perguntaSelecionadaId) || perguntas[0] || null;
  }, [perguntas, perguntaSelecionadaId]);

  const dadosGraficoPergunta = useMemo(() => {
    if (!perguntaSelecionada) return [];

    const contagem: Record<string, number> = {};

    avaliacoesFiltradas.forEach((av) => {
      const resps = av.id ? mapRespostas[av.id] : undefined;
      if (!resps) return;
      const val = resps[perguntaSelecionada.id];
      if (val !== undefined && val !== null && val !== "") {
        contagem[val] = (contagem[val] || 0) + 1;
      }
    });

    // Se a pergunta tem opções definidas, formata os rótulos de forma bonita
    if (perguntaSelecionada.tipo === "boolean") {
      const simCount = contagem["true"] || contagem["Sim"] || 0;
      const naoCount = contagem["false"] || contagem["Não"] || 0;
      return [
        { chave: "Sim", rotulo: "Sim (Conforme)", quantidade: simCount, cor: "#10b981" },
        { chave: "Não", rotulo: "Não (Ajuste)", quantidade: naoCount, cor: "#ef4444" }
      ];
    }

    if (perguntaSelecionada.tipo === "rate_5") {
      return ["1", "2", "3", "4", "5"].map((notaKey) => {
        const rotulo = perguntaSelecionada.opcoes?.[notaKey]
          ? `${notaKey} - ${perguntaSelecionada.opcoes[notaKey]}`
          : `Nota ${notaKey}`;
        return {
          chave: notaKey,
          rotulo,
          quantidade: contagem[notaKey] || 0,
          cor: COLORS_RATINGS[notaKey] || "#8b5cf6"
        };
      });
    }

    if (perguntaSelecionada.tipo === "rate_3") {
      return ["1", "2", "3"].map((notaKey) => {
        const rotulo = perguntaSelecionada.opcoes?.[notaKey]
          ? `${notaKey} - ${perguntaSelecionada.opcoes[notaKey]}`
          : `Nível ${notaKey}`;
        return {
          chave: notaKey,
          rotulo,
          quantidade: contagem[notaKey] || 0,
          cor: notaKey === "3" ? "#10b981" : notaKey === "2" ? "#3b82f6" : "#f59e0b"
        };
      });
    }

    return Object.entries(contagem).map(([k, count], idx) => ({
      chave: k,
      rotulo: k,
      quantidade: count,
      cor: COLORS_PALETTE[idx % COLORS_PALETTE.length]
    }));
  }, [avaliacoesFiltradas, perguntaSelecionada, mapRespostas]);

  // Gráfico 4: Evolução Temporal das Avaliações
  const dadosGraficoTempo = useMemo(() => {
    const agrupado: Record<string, number> = {};

    avaliacoesFiltradas.forEach((av) => {
      if (!av.data) return;
      // Formato YYYY-MM
      const partes = av.data.split("-");
      if (partes.length >= 2) {
        const chaveMesAno = `${partes[0]}-${partes[1]}`;
        agrupado[chaveMesAno] = (agrupado[chaveMesAno] || 0) + 1;
      }
    });

    return Object.keys(agrupado)
      .sort()
      .map((chave) => {
        const [ano, mes] = chave.split("-");
        const nomesMeses = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];
        const mesIndex = parseInt(mes, 10) - 1;
        const rotulo = `${nomesMeses[mesIndex] || mes}/${ano.slice(2)}`;
        return {
          periodo: rotulo,
          quantidade: agrupado[chave]
        };
      });
  }, [avaliacoesFiltradas]);

  const temFiltroAtivo =
    filtroModelo !== "todos" ||
    filtroSetor !== "todos" ||
    filtroGestor !== "todos" ||
    filtroPeriodo !== "todos";

  const limparFiltros = () => {
    setFiltroModelo("todos");
    setFiltroSetor("todos");
    setFiltroGestor("todos");
    setFiltroPeriodo("todos");
  };

  if (carregando) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-600 font-medium">Carregando métricas e dados analíticos...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Mensagem de Exportação */}
      {mensagemExportacao && (
        <div className="p-4 rounded-xl text-sm bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between shadow-sm">
          <span>✅ {mensagemExportacao}</span>
          <button
            onClick={() => setMensagemExportacao(null)}
            className="text-xs font-semibold hover:opacity-75"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Banner se estiver em modo local */}
      {!isSupabaseConfigured && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div>
            <p className="font-semibold flex items-center gap-1.5">
              <span>⚠️</span> Modo Local Ativo (Supabase não conectado)
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              Os dados e gráficos abaixo refletem as avaliações salvas localmente no seu navegador.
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

      {/* Cabeçalho da Página */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Dashboard & Métricas Analíticas
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Visão consolidada de desempenho por setor, evolução temporal e detalhes de respostas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={carregarDados}
            className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-lg text-sm font-medium transition-colors shadow-xs flex items-center gap-1.5"
            title="Recarregar dados"
          >
            <svg className="w-4 h-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Atualizar</span>
          </button>

          <button
            onClick={lidarComExportacao}
            disabled={exportando || avaliacoes.length === 0}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-2 shadow-xs"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>{exportando ? "Exportando..." : "Exportar Excel"}</span>
          </button>

          <Link
            href="/"
            className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors shadow-xs"
          >
            + Nova Avaliação
          </Link>
        </div>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-primary-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
            </svg>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Filtros de Análise
            </span>
          </div>

          {temFiltroAtivo && (
            <button
              onClick={limparFiltros}
              className="text-xs font-semibold text-primary-600 hover:text-primary-800 transition-colors"
            >
              Limpar Filtros ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Filtro Modelo */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Modelo / Tipo</label>
            <select
              value={filtroModelo}
              onChange={(e) => setFiltroModelo(e.target.value)}
              className="w-full text-sm rounded-lg border-slate-300 shadow-xs focus:border-primary-500 focus:ring-primary-500 bg-slate-50/50 p-2 border"
            >
              <option value="todos">Todos os Modelos</option>
              {modelos.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  {mod.nome}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro Setor */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Setor</label>
            <select
              value={filtroSetor}
              onChange={(e) => setFiltroSetor(e.target.value)}
              className="w-full text-sm rounded-lg border-slate-300 shadow-xs focus:border-primary-500 focus:ring-primary-500 bg-slate-50/50 p-2 border"
            >
              <option value="todos">Todos os Setores</option>
              {opcoesSetores.map((setor) => (
                <option key={setor} value={setor}>
                  {setor}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro Gestor */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Gestor / Avaliador</label>
            <select
              value={filtroGestor}
              onChange={(e) => setFiltroGestor(e.target.value)}
              className="w-full text-sm rounded-lg border-slate-300 shadow-xs focus:border-primary-500 focus:ring-primary-500 bg-slate-50/50 p-2 border"
            >
              <option value="todos">Todos os Gestores</option>
              {opcoesGestores.map((gestor) => (
                <option key={gestor} value={gestor}>
                  {gestor}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro Período */}
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Período</label>
            <select
              value={filtroPeriodo}
              onChange={(e) => setFiltroPeriodo(e.target.value)}
              className="w-full text-sm rounded-lg border-slate-300 shadow-xs focus:border-primary-500 focus:ring-primary-500 bg-slate-50/50 p-2 border"
            >
              <option value="todos">Todo o histórico</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="90d">Últimos 90 dias</option>
              <option value="ano">Ano Atual ({new Date().getFullYear()})</option>
            </select>
          </div>
        </div>
      </div>

      {/* Cards de Métricas Principais (KPIs) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total de Avaliações */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Total de Avaliações
            </span>
            <div className="w-8 h-8 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center font-bold">
              📋
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{kpis.total}</span>
            <span className="text-xs text-slate-500">
              {temFiltroAtivo ? `de ${avaliacoes.length} no total` : "registradas"}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">Registros no escopo filtrado</p>
        </div>

        {/* KPI 2: Colaboradores Únicos */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Colaboradores
            </span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              👥
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{kpis.colaboradoresUnicos}</span>
            <span className="text-xs text-slate-500">únicos avaliados</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Distribuição em {kpis.setoresAtivos} setor(es)
          </p>
        </div>

        {/* KPI 3: Média Geral */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Média de Desempenho
            </span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              ⭐
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{kpis.mediaGeral}</span>
            <span className="text-xs text-slate-500">/ 5.0</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            {kpis.qtdNotas > 0 ? `${kpis.qtdNotas} notas apuradas` : "Sem notas graduadas"}
          </p>
        </div>

        {/* KPI 4: Adesão Positiva (Sim/Não) */}
        <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Conformidade Sim/Não
            </span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold">
              ✓
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-slate-900">{kpis.taxaPositividade}</span>
            <span className="text-xs text-slate-500">respostas &quot;Sim&quot;</span>
          </div>
          <p className="text-xs text-slate-400 mt-1">Critérios de conformidade e cumprimento</p>
        </div>
      </div>

      {avaliacoesFiltradas.length === 0 ? (
        <div className="p-12 text-center bg-white rounded-xl border border-slate-200 text-slate-500 space-y-3">
          <div className="text-4xl">📊</div>
          <h3 className="text-lg font-bold text-slate-800">Nenhuma avaliação encontrada com os filtros selecionados</h3>
          <p className="text-sm max-w-md mx-auto">
            {avaliacoes.length === 0
              ? "Você ainda não possui avaliações cadastradas. Crie uma nova avaliação para visualizar os gráficos analíticos."
              : "Tente redefinir os filtros de setor, gestor ou período para exibir os dados."}
          </p>
          {temFiltroAtivo && (
            <button
              onClick={limparFiltros}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
            >
              Limpar Filtros
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Grade de Gráficos 1 e 2 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Gráfico 1: Média por Setor */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Média de Desempenho por Setor</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pontuação média (escala de 1 a 5) calculada para cada setor.
                </p>
              </div>

              <div className="h-72 w-full">
                {mounted ? (
                  dadosGraficoSetor.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dadosGraficoSetor} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis
                          dataKey="setor"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          interval={0}
                          angle={-20}
                          textAnchor="end"
                          height={50}
                        />
                        <YAxis
                          domain={[0, 5]}
                          ticks={[0, 1, 2, 3, 4, 5]}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const d = payload[0].payload;
                              return (
                                <div className="bg-slate-900 text-white text-xs p-3 rounded-lg shadow-lg space-y-1">
                                  <p className="font-bold">{d.setor}</p>
                                  <p>Média: <strong className="text-amber-300">{d.media} / 5.0</strong></p>
                                  <p className="text-slate-300">Avaliações: {d.avaliacoes}</p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar
                          dataKey="media"
                          fill="#5A2D91"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      Dados insuficientes para calcular média por setor.
                    </div>
                  )
                ) : (
                  <div className="h-full bg-slate-50 rounded-lg animate-pulse" />
                )}
              </div>
            </div>

            {/* Gráfico 2: Desempenho por Seção / Competência */}
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Desempenho por Competência / Seção</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Comparativo de médias entre as seções do formulário.
                </p>
              </div>

              <div className="h-72 w-full">
                {mounted ? (
                  dadosGraficoSecao.length > 0 ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dadosGraficoSecao} layout="vertical" margin={{ top: 10, right: 20, left: 20, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                        <XAxis
                          type="number"
                          domain={[0, 5]}
                          ticks={[0, 1, 2, 3, 4, 5]}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                        />
                        <YAxis
                          dataKey="secao"
                          type="category"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          width={140}
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const d = payload[0].payload;
                              return (
                                <div className="bg-slate-900 text-white text-xs p-3 rounded-lg shadow-lg space-y-1">
                                  <p className="font-bold">{d.secao}</p>
                                  <p>Nota média: <strong className="text-emerald-400">{d.media} / 5.0</strong></p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar
                          dataKey="media"
                          fill="#8b5cf6"
                          radius={[0, 6, 6, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full flex items-center justify-center text-xs text-slate-400">
                      Nenhuma nota registrada para as seções.
                    </div>
                  )
                ) : (
                  <div className="h-full bg-slate-50 rounded-lg animate-pulse" />
                )}
              </div>
            </div>
          </div>

          {/* Gráfico 3: Análise Detalhada por Pergunta (Deep Dive) */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Distribuição das Respostas por Pergunta</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Selecione qualquer pergunta do questionário para auditar a distribuição dos votos.
                </p>
              </div>

              <div className="sm:max-w-xs w-full">
                <select
                  value={perguntaSelecionadaId}
                  onChange={(e) => setPerguntaSelecionadaId(e.target.value)}
                  className="w-full text-xs rounded-lg border-slate-300 shadow-xs focus:border-primary-500 focus:ring-primary-500 bg-slate-50 p-2 border font-medium"
                >
                  {perguntas.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.texto}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {perguntaSelecionada ? (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
                <div className="lg:col-span-2 h-64 w-full">
                  {mounted ? (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dadosGraficoPergunta} margin={{ top: 10, right: 10, left: -20, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis
                          dataKey="rotulo"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          interval={0}
                          angle={-15}
                          textAnchor="end"
                          height={50}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const d = payload[0].payload;
                              return (
                                <div className="bg-slate-900 text-white text-xs p-3 rounded-lg shadow-lg">
                                  <p className="font-bold">{d.rotulo}</p>
                                  <p className="mt-1">Votos: <strong className="text-amber-300">{d.quantidade}</strong></p>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Bar dataKey="quantidade" radius={[6, 6, 0, 0]}>
                          {dadosGraficoPergunta.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.cor || COLORS_PALETTE[index % COLORS_PALETTE.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  ) : (
                    <div className="h-full bg-slate-50 rounded-lg animate-pulse" />
                  )}
                </div>

                {/* Resumo lateral dos votos da pergunta */}
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
                  <div className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-700 block mb-0.5">Pergunta:</span>
                    <p className="font-medium text-slate-800 leading-snug">{perguntaSelecionada.texto}</p>
                    <span className="inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-200 text-slate-700">
                      Tipo: {perguntaSelecionada.tipo === "boolean" ? "Sim / Não" : perguntaSelecionada.tipo === "rate_5" ? "Escala 1 a 5" : "Escala 1 a 3"}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 pt-1">
                    {dadosGraficoPergunta.map((item, idx) => (
                      <div key={idx} className="py-1.5 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-slate-700 font-medium truncate max-w-[170px]" title={item.rotulo}>
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: item.cor }}
                          />
                          {item.rotulo}
                        </span>
                        <strong className="text-slate-900 ml-2">{item.quantidade}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Nenhuma pergunta encontrada.</p>
            )}
          </div>

          {/* Gráfico 4: Evolução Temporal das Avaliações */}
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Evolução do Volume de Avaliações</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Quantidade de avaliações concluídas por mês.
              </p>
            </div>

            <div className="h-64 w-full">
              {mounted ? (
                dadosGraficoTempo.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={dadosGraficoTempo} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorTempo" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#5A2D91" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#5A2D91" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="periodo" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            return (
                              <div className="bg-slate-900 text-white text-xs p-3 rounded-lg shadow-lg">
                                <p className="font-bold">{d.periodo}</p>
                                <p className="mt-1">Avaliações: <strong className="text-emerald-400">{d.quantidade}</strong></p>
                              </div>
                            );
                          }
                          return null;
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="quantidade"
                        stroke="#5A2D91"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#colorTempo)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    Histórico com datas não disponível no momento.
                  </div>
                )
              ) : (
                <div className="h-full bg-slate-50 rounded-lg animate-pulse" />
              )}
            </div>
          </div>

          {/* Tabela Resumo Consolidado por Setor */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-slate-900 text-sm">Resumo Geral por Setor</h3>
                <p className="text-xs text-slate-500">Métricas tabulares consolidadas.</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-100 text-slate-500 font-semibold uppercase">
                  <tr>
                    <th className="px-4 py-3">Setor</th>
                    <th className="px-4 py-3 text-center">Total de Avaliações</th>
                    <th className="px-4 py-3 text-center">Média Geral</th>
                    <th className="px-4 py-3 text-right">Classificação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dadosGraficoSetor.map((row, idx) => {
                    let statusLabel = "Sem dados";
                    let statusCor = "bg-slate-100 text-slate-700";

                    if (row.media >= 4.2) {
                      statusLabel = "Excelente";
                      statusCor = "bg-emerald-100 text-emerald-800";
                    } else if (row.media >= 3.0) {
                      statusLabel = "Bom";
                      statusCor = "bg-blue-100 text-blue-800";
                    } else if (row.media >= 2.0) {
                      statusLabel = "Regular";
                      statusCor = "bg-amber-100 text-amber-800";
                    } else if (row.media > 0) {
                      statusLabel = "Atenção";
                      statusCor = "bg-rose-100 text-rose-800";
                    }

                    return (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 font-semibold text-slate-800">{row.setor}</td>
                        <td className="px-4 py-3 text-center font-medium">{row.avaliacoes}</td>
                        <td className="px-4 py-3 text-center font-bold text-primary-600">
                          {row.media > 0 ? `${row.media} / 5.0` : "-"}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className={`inline-block px-2.5 py-1 rounded-full font-bold text-[11px] ${statusCor}`}>
                            {statusLabel}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
