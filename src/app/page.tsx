"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  SETORES_PADRAO,
  OPCOES_DEFAULT_RATE_5,
  OPCOES_DEFAULT_RATE_3,
  OPCOES_DEFAULT_BOOLEAN,
  MODELOS_INICIAIS_MOCK,
  SECOES_INICIAIS_MOCK
} from "@/lib/constants";
import type { Secao, Avaliacao, ModeloAvaliacao, Pergunta } from "@/types/database";

export default function Home() {
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);

  const [modelos, setModelos] = useState<ModeloAvaliacao[]>([]);
  const [modeloSelecionadoId, setModeloSelecionadoId] = useState<string>("");

  const [secoes, setSecoes] = useState<Secao[]>([]);
  const [etapaAtual, setEtapaAtual] = useState(0);

  // Estado do formulário
  const [dadosGerais, setDadosGerais] = useState({
    gestor: "",
    colaborador: "",
    setor: SETORES_PADRAO[0],
    data: new Date().toISOString().split("T")[0],
    pontos_fortes: "",
    oportunidades: "",
    plano_desenvolvimento: "",
    comentarios_gestor: "",
    comentarios_colaborador: ""
  });

  // Map: pergunta_id -> valor selecionado
  const [respostas, setRespostas] = useState<Record<string, string>>({});

  useEffect(() => {
    inicializarFormulario();
  }, []);

  async function inicializarFormulario() {
    setCarregando(true);
    setErro(null);

    if (!isSupabaseConfigured) {
      const storedModelos = localStorage.getItem("app_modelos");
      let mods: ModeloAvaliacao[] = storedModelos ? JSON.parse(storedModelos) : MODELOS_INICIAIS_MOCK;
      mods = mods.filter((m) => m.ativo);

      if (mods.length === 0) {
        mods = MODELOS_INICIAIS_MOCK;
      }

      setModelos(mods);
      const modPadraoId = mods[0].id;
      setModeloSelecionadoId(modPadraoId);
      carregarQuestionarioLocal(modPadraoId);
      setCarregando(false);
      return;
    }

    try {
      const { data: modelosData, error: modelosError } = await supabase
        .from("modelos_avaliacao")
        .select("*")
        .eq("ativo", true)
        .order("created_at", { ascending: true });

      if (modelosError) throw modelosError;

      if (modelosData && modelosData.length > 0) {
        setModelos(modelosData);
        const modId = modelosData[0].id;
        setModeloSelecionadoId(modId);
        await carregarQuestionarioSupabase(modId);
      } else {
        // Fallback para mock
        setModelos(MODELOS_INICIAIS_MOCK);
        setModeloSelecionadoId(MODELOS_INICIAIS_MOCK[0].id);
        setSecoes(SECOES_INICIAIS_MOCK);
      }
    } catch (e: any) {
      console.error(e);
      setModelos(MODELOS_INICIAIS_MOCK);
      setModeloSelecionadoId(MODELOS_INICIAIS_MOCK[0].id);
      setSecoes(SECOES_INICIAIS_MOCK);
    } finally {
      setCarregando(false);
    }
  }

  function carregarQuestionarioLocal(modId: string) {
    const localSecoes = localStorage.getItem("app_secoes");
    const localPerguntas = localStorage.getItem("app_perguntas");

    if (localSecoes && localPerguntas) {
      try {
        const parsedSecoes: Secao[] = JSON.parse(localSecoes);
        const parsedPerguntas: Pergunta[] = JSON.parse(localPerguntas);

        const secoesFiltradas = parsedSecoes.filter((s) => !s.modelo_id || s.modelo_id === modId);
        const montadas = secoesFiltradas.map((s) => ({
          ...s,
          perguntas: parsedPerguntas.filter((p) => p.secao_id === s.id)
        }));
        setSecoes(montadas);
        return;
      } catch {
        // ignore
      }
    }

    setSecoes(SECOES_INICIAIS_MOCK);
  }

  async function carregarQuestionarioSupabase(modId: string) {
    const { data: secoesData, error: secoesError } = await supabase
      .from("secoes")
      .select("*")
      .eq("modelo_id", modId)
      .order("ordem", { ascending: true });

    if (secoesError || !secoesData || secoesData.length === 0) {
      setSecoes([]);
      return;
    }

    const secoesIds = secoesData.map((s) => s.id);
    const { data: perguntasData, error: perguntasError } = await supabase
      .from("perguntas")
      .select("*")
      .in("secao_id", secoesIds)
      .order("ordem", { ascending: true });

    if (perguntasError) throw perguntasError;

    const secoesMontadas = secoesData.map((s) => ({
      ...s,
      perguntas: (perguntasData || []).filter((p) => p.secao_id === s.id)
    }));
    setSecoes(secoesMontadas);
  }

  async function trocarModelo(novoModeloId: string) {
    setModeloSelecionadoId(novoModeloId);
    setRespostas({});
    if (!isSupabaseConfigured) {
      carregarQuestionarioLocal(novoModeloId);
    } else {
      setCarregando(true);
      await carregarQuestionarioSupabase(novoModeloId);
      setCarregando(false);
    }
  }

  const totalEtapas = 2 + secoes.length;

  const avancar = () => {
    if (etapaAtual === 0) {
      if (!dadosGerais.gestor.trim()) return alert("Por favor, informe o Gestor.");
      if (!dadosGerais.colaborador.trim()) return alert("Por favor, informe o Colaborador.");
    } else if (etapaAtual > 0 && etapaAtual <= secoes.length) {
      const secaoAtual = secoes[etapaAtual - 1];
      const perguntasSecao = secaoAtual.perguntas || [];
      for (const p of perguntasSecao) {
        if (!respostas[p.id]) {
          return alert(`Por favor, responda a pergunta: "${p.texto}"`);
        }
      }
    }

    if (etapaAtual < totalEtapas - 1) {
      setEtapaAtual(etapaAtual + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      enviarAvaliacao();
    }
  };

  const voltar = () => {
    if (etapaAtual > 0) {
      setEtapaAtual(etapaAtual - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const enviarAvaliacao = async () => {
    setEnviando(true);
    setErro(null);

    // Caso o Supabase não esteja conectado, salva no LocalStorage (modo demonstração)
    if (!isSupabaseConfigured) {
      const novaAvaliacao = {
        id: "local-" + Date.now(),
        modelo_id: modeloSelecionadoId,
        ...dadosGerais,
        respostas,
        created_at: new Date().toISOString()
      };
      const existentes = JSON.parse(localStorage.getItem("app_avaliacoes") || "[]");
      existentes.unshift(novaAvaliacao);
      localStorage.setItem("app_avaliacoes", JSON.stringify(existentes));

      setMensagemSucesso("Avaliação gravada com sucesso em modo demonstração local!");
      limparFormulario();
      setEnviando(false);
      return;
    }

    try {
      const { data: avaliacaoSalva, error: erroAvaliacao } = await supabase
        .from("avaliacoes")
        .insert({
          modelo_id: modeloSelecionadoId,
          gestor: dadosGerais.gestor,
          colaborador: dadosGerais.colaborador,
          setor: dadosGerais.setor,
          data: dadosGerais.data,
          pontos_fortes: dadosGerais.pontos_fortes,
          oportunidades: dadosGerais.oportunidades,
          plano_desenvolvimento: dadosGerais.plano_desenvolvimento,
          comentarios_gestor: dadosGerais.comentarios_gestor,
          comentarios_colaborador: dadosGerais.comentarios_colaborador
        })
        .select()
        .single();

      if (erroAvaliacao) throw erroAvaliacao;

      const batchRespostas = Object.entries(respostas).map(([pergunta_id, valor]) => ({
        avaliacao_id: avaliacaoSalva.id,
        pergunta_id,
        valor
      }));

      if (batchRespostas.length > 0) {
        const { error: erroRespostas } = await supabase.from("respostas").insert(batchRespostas);
        if (erroRespostas) throw erroRespostas;
      }

      setMensagemSucesso("Avaliação salva com sucesso no Supabase!");
      limparFormulario();
    } catch (e: any) {
      console.error(e);
      setErro(e.message || "Erro ao salvar avaliação no Supabase.");
    } finally {
      setEnviando(false);
    }
  };

  const limparFormulario = () => {
    setRespostas({});
    setDadosGerais({
      gestor: "",
      colaborador: "",
      setor: SETORES_PADRAO[0],
      data: new Date().toISOString().split("T")[0],
      pontos_fortes: "",
      oportunidades: "",
      plano_desenvolvimento: "",
      comentarios_gestor: "",
      comentarios_colaborador: ""
    });
    setEtapaAtual(0);
  };

  if (carregando) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh] gap-3">
        <div className="w-10 h-10 border-4 border-primary-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-slate-600 font-medium">Carregando formulário...</p>
      </div>
    );
  }

  const modeloAtualObj = modelos.find((m) => m.id === modeloSelecionadoId);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Cabeçalho com Logo da Clínica e Título */}
      <div className="text-center pt-2 pb-1">
        <img
          src="/logo.png"
          alt="Logo da Clínica"
          className="h-16 w-auto max-w-[220px] mx-auto mb-3 object-contain drop-shadow-sm"
        />
        <h1 className="text-2xl sm:text-3xl font-bold text-primary-600 tracking-tight">
          Avaliação de Desempenho
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Acompanhamento e evolução contínua de competências e entregas.
        </p>
      </div>

      {/* Banner Informativo se o Supabase não estiver conectado */}
      {!isSupabaseConfigured && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div>
            <p className="font-semibold flex items-center gap-1.5">
              <span>⚠️</span> Supabase não conectado (Modo Demonstração Local Ativo)
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              As avaliações serão salvas localmente no navegador até você cadastrar suas credenciais no arquivo <code>.env.local</code>.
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

      {/* Alerta de Sucesso */}
      {mensagemSucesso && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-lg flex items-center justify-between shadow-sm">
          <span>{mensagemSucesso}</span>
          <button onClick={() => setMensagemSucesso(null)} className="text-emerald-700 font-bold ml-4">✕</button>
        </div>
      )}

      {/* Alerta de Erro */}
      {erro && (
        <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-lg flex items-center justify-between shadow-sm">
          <span>{erro}</span>
          <button onClick={() => setErro(null)} className="text-rose-700 font-bold ml-4">✕</button>
        </div>
      )}

      {/* Barra de Progresso */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm space-y-2">
        <div className="flex justify-between text-xs font-semibold text-slate-500 uppercase tracking-wider">
          <span>Progresso da Avaliação</span>
          <span>Etapa {etapaAtual + 1} de {totalEtapas}</span>
        </div>
        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
          <div
            className="bg-primary-600 h-2.5 rounded-full transition-all duration-300"
            style={{ width: `${Math.round(((etapaAtual + 1) / totalEtapas) * 100)}%` }}
          />
        </div>
      </div>

      {/* Conteúdo da Etapa */}
      <div className="bg-white p-6 sm:p-8 rounded-xl border border-slate-200 shadow-sm">
        {/* ETAPA 0: DADOS GERAIS */}
        {etapaAtual === 0 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Identificação da Avaliação</h2>
              <p className="text-sm text-slate-500">Informe os responsáveis e o modelo da avaliação.</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Seletor de Modelo de Avaliação */}
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-slate-800 mb-1">
                  Tipo / Modelo de Avaliação
                </label>
                {modelos.length > 1 ? (
                  <select
                    value={modeloSelecionadoId}
                    onChange={(e) => trocarModelo(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white font-medium text-slate-800"
                  >
                    {modelos.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nome}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-semibold text-slate-800 flex items-center justify-between">
                    <span>{modeloAtualObj?.nome || "Avaliação Padrão"}</span>
                    <span className="text-xs text-slate-500 font-normal">Modelo Padrão</span>
                  </div>
                )}
                {modeloAtualObj?.descricao && (
                  <p className="text-xs text-slate-500 mt-1">{modeloAtualObj.descricao}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Gestor(a)</label>
                <input
                  type="text"
                  value={dadosGerais.gestor}
                  onChange={(e) => setDadosGerais({ ...dadosGerais, gestor: e.target.value })}
                  placeholder="Nome do avaliador"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Colaborador(a)</label>
                <input
                  type="text"
                  value={dadosGerais.colaborador}
                  onChange={(e) => setDadosGerais({ ...dadosGerais, colaborador: e.target.value })}
                  placeholder="Nome do colaborador"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Setor</label>
                <select
                  value={dadosGerais.setor}
                  onChange={(e) => setDadosGerais({ ...dadosGerais, setor: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                >
                  {SETORES_PADRAO.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Data</label>
                <input
                  type="date"
                  value={dadosGerais.data}
                  onChange={(e) => setDadosGerais({ ...dadosGerais, data: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* ETAPAS 1 a N: SEÇÕES COM PERGUNTAS */}
        {etapaAtual > 0 && etapaAtual <= secoes.length && (
          <div className="space-y-6">
            {(() => {
              const secao = secoes[etapaAtual - 1];
              return (
                <>
                  <div className="border-b border-slate-200 pb-4">
                    <h2 className="text-xl font-bold text-slate-900">{secao.titulo}</h2>
                    {secao.descricao && (
                      <p className="text-sm text-slate-500 mt-1">{secao.descricao}</p>
                    )}
                  </div>

                  <div className="space-y-6">
                    {(secao.perguntas || []).length === 0 ? (
                      <div className="p-4 text-sm text-slate-500 italic">
                        Nenhuma pergunta cadastrada nesta seção.
                      </div>
                    ) : (
                      (secao.perguntas || []).map((pergunta, idx) => {
                        const opcoes = pergunta.opcoes || {};
                        const entradasOpcoes = Object.entries(opcoes);

                        return (
                          <div key={pergunta.id} className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                            <p className="font-semibold text-slate-800 text-sm">
                              {idx + 1}. {pergunta.texto}
                            </p>

                            <div className="grid grid-cols-2 sm:grid-cols-3 md:flex md:flex-wrap gap-2 pt-1">
                              {entradasOpcoes.map(([valor, rotulo]) => {
                                const checked = respostas[pergunta.id] === valor;
                                return (
                                  <label
                                    key={valor}
                                    className={`flex-1 min-w-[90px] flex flex-col items-center justify-center p-2.5 rounded-lg border text-center cursor-pointer transition-all ${
                                      checked
                                        ? "bg-primary-50 border-primary-500 text-primary-700 font-medium ring-2 ring-primary-200"
                                        : "bg-white border-slate-200 text-slate-700 hover:bg-slate-100"
                                    }`}
                                  >
                                    <input
                                      type="radio"
                                      name={`pergunta_${pergunta.id}`}
                                      value={valor}
                                      checked={checked}
                                      onChange={() => setRespostas({ ...respostas, [pergunta.id]: valor })}
                                      className="sr-only"
                                    />
                                    <span className="text-xs">{rotulo}</span>
                                    <span className="text-[10px] text-slate-400 mt-0.5">({valor})</span>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}

        {/* ETAPA FINAL: FEEDBACK QUALITATIVO E PLANO */}
        {etapaAtual === totalEtapas - 1 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Feedback Qualitativo & Plano de Ação</h2>
              <p className="text-sm text-slate-500">
                Registre os pontos de destaque, oportunidades de melhoria e compromissos.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Pontos Fortes
                </label>
                <textarea
                  rows={3}
                  value={dadosGerais.pontos_fortes}
                  onChange={(e) => setDadosGerais({ ...dadosGerais, pontos_fortes: e.target.value })}
                  placeholder="O que o colaborador tem feito de excelente..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Oportunidades de Melhoria
                </label>
                <textarea
                  rows={3}
                  value={dadosGerais.oportunidades}
                  onChange={(e) => setDadosGerais({ ...dadosGerais, oportunidades: e.target.value })}
                  placeholder="Aspectos que precisam de atenção ou desenvolvimento..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Plano de Desenvolvimento Individual (PDI)
                </label>
                <textarea
                  rows={3}
                  value={dadosGerais.plano_desenvolvimento}
                  onChange={(e) => setDadosGerais({ ...dadosGerais, plano_desenvolvimento: e.target.value })}
                  placeholder="Ações práticas, metas acordadas e prazos..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Comentários Finais do(a) Gestor(a)
                  </label>
                  <textarea
                    rows={2}
                    value={dadosGerais.comentarios_gestor}
                    onChange={(e) => setDadosGerais({ ...dadosGerais, comentarios_gestor: e.target.value })}
                    placeholder="Considerações adicionais da liderança..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Comentários Finais do(a) Colaborador(a)
                  </label>
                  <textarea
                    rows={2}
                    value={dadosGerais.comentarios_colaborador}
                    onChange={(e) => setDadosGerais({ ...dadosGerais, comentarios_colaborador: e.target.value })}
                    placeholder="Considerações e percepções do colaborador..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Botões de Ação */}
        <div className="flex justify-between items-center pt-6 mt-6 border-t border-slate-200">
          <button
            type="button"
            onClick={voltar}
            disabled={etapaAtual === 0 || enviando}
            className={`px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 transition-colors ${
              etapaAtual === 0 ? "opacity-0 pointer-events-none" : "hover:bg-slate-100"
            }`}
          >
            ← Voltar
          </button>

          <button
            type="button"
            onClick={avancar}
            disabled={enviando}
            className="px-6 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium shadow-sm transition-colors flex items-center gap-2"
          >
            {enviando ? (
              <>
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Gravando...</span>
              </>
            ) : etapaAtual === totalEtapas - 1 ? (
              "Finalizar e Salvar Avaliação"
            ) : (
              "Próxima Etapa →"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
