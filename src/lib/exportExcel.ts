import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { MODELOS_INICIAIS_MOCK } from "@/lib/constants";
import type { Avaliacao, Secao, Pergunta, Resposta, ModeloAvaliacao } from "@/types/database";

export async function exportarAvaliacoesParaExcel(): Promise<void> {
  let modelos: ModeloAvaliacao[] = [];
  let secoes: Secao[] = [];
  let perguntas: Pergunta[] = [];
  let avaliacoes: Avaliacao[] = [];
  const mapRespostas: Record<string, Record<string, string>> = {};

  if (isSupabaseConfigured) {
    const [modelosRes, secoesRes, perguntasRes, avaliacoesRes, respostasRes] = await Promise.all([
      supabase.from("modelos_avaliacao").select("*"),
      supabase.from("secoes").select("*").order("ordem", { ascending: true }),
      supabase.from("perguntas").select("*").order("ordem", { ascending: true }),
      supabase.from("avaliacoes").select("*").order("data", { ascending: false }),
      supabase.from("respostas").select("*")
    ]);

    if (secoesRes.error) throw secoesRes.error;
    if (perguntasRes.error) throw perguntasRes.error;
    if (avaliacoesRes.error) throw avaliacoesRes.error;
    if (respostasRes.error) throw respostasRes.error;

    modelos = modelosRes.data || [];
    secoes = secoesRes.data || [];
    perguntas = perguntasRes.data || [];
    avaliacoes = avaliacoesRes.data || [];

    const respostasList = (respostasRes.data as Resposta[]) || [];
    respostasList.forEach((r) => {
      if (!r.avaliacao_id) return;
      if (!mapRespostas[r.avaliacao_id]) {
        mapRespostas[r.avaliacao_id] = {};
      }
      mapRespostas[r.avaliacao_id][r.pergunta_id] = r.valor;
    });
  } else {
    const localModelos = localStorage.getItem("app_modelos");
    const localSecoes = localStorage.getItem("app_secoes");
    const localPerguntas = localStorage.getItem("app_perguntas");
    const localAvaliacoes = localStorage.getItem("app_avaliacoes");

    modelos = localModelos ? JSON.parse(localModelos) : MODELOS_INICIAIS_MOCK;
    secoes = localSecoes ? JSON.parse(localSecoes) : [];
    perguntas = localPerguntas ? JSON.parse(localPerguntas) : [];
    const avaliacoesParsed = localAvaliacoes ? JSON.parse(localAvaliacoes) : [];

    avaliacoes = avaliacoesParsed.map((av: any) => {
      if (av.id && av.respostas) {
        mapRespostas[av.id] = av.respostas;
      }
      return av;
    });
  }

  if (avaliacoes.length === 0) {
    throw new Error("Nenhuma avaliação encontrada para exportar.");
  }

  const modeloMap = new Map(modelos.map((m) => [m.id, m.nome]));
  const secaoMap = new Map(secoes.map((s) => [s.id, s.titulo]));

  // Ordenar perguntas de acordo com a ordem da seção e depois da própria pergunta
  const perguntasOrdenadas = [...perguntas].sort((a, b) => {
    const secaoA = secoes.find((s) => s.id === a.secao_id)?.ordem ?? 0;
    const secaoB = secoes.find((s) => s.id === b.secao_id)?.ordem ?? 0;
    if (secaoA !== secaoB) return secaoA - secaoB;
    return a.ordem - b.ordem;
  });

  const rows = avaliacoes.map((av) => {
    const modeloNome = (av.modelo_id && modeloMap.get(av.modelo_id)) || "Avaliação Padrão";
    const row: Record<string, string | number> = {
      "ID": av.id || "",
      "Data": av.data || "",
      "Modelo / Tipo": modeloNome,
      "Colaborador": av.colaborador || "",
      "Gestor": av.gestor || "",
      "Setor": av.setor || ""
    };

    // Colunas de cada pergunta
    perguntasOrdenadas.forEach((p) => {
      const secaoTitulo = secaoMap.get(p.secao_id) || "Geral";
      const colNome = `[${secaoTitulo}] ${p.texto}`;
      const valor = av.id ? (mapRespostas[av.id]?.[p.id] ?? "") : "";

      let textoValor = valor;
      if (valor && p.opcoes && p.opcoes[valor]) {
        textoValor = `${valor} - ${p.opcoes[valor]}`;
      } else if (valor === "true") {
        textoValor = "Sim";
      } else if (valor === "false") {
        textoValor = "Não";
      }

      row[colNome] = textoValor || "-";
    });

    // Campos descritivos
    row["Pontos Fortes"] = av.pontos_fortes || "";
    row["Oportunidades de Melhoria"] = av.oportunidades || "";
    row["Plano de Desenvolvimento"] = av.plano_desenvolvimento || "";
    row["Comentários do Gestor"] = av.comentarios_gestor || "";
    row["Comentários do Colaborador"] = av.comentarios_colaborador || "";

    return row;
  });

  // Carregamento dinâmico da biblioteca XLSX
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.json_to_sheet(rows);

  // Ajuste inteligente das larguras de colunas
  const colWidths = Object.keys(rows[0] || {}).map((col) => {
    const maxContentLen = Math.max(
      col.length,
      ...rows.map((r) => String(r[col] || "").length)
    );
    return { wch: Math.min(Math.max(maxContentLen + 3, 12), 60) };
  });
  ws["!cols"] = colWidths;

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Avaliações");

  const dataAtual = new Date().toISOString().split("T")[0];
  XLSX.writeFile(wb, `Avaliacoes_Desempenho_${dataAtual}.xlsx`);
}
