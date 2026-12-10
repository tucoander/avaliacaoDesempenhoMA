"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { OPCOES_DEFAULT_RATE_5, OPCOES_DEFAULT_RATE_3, OPCOES_DEFAULT_BOOLEAN } from "@/lib/constants";
import type { Secao, Pergunta, TipoPergunta } from "@/types/database";

const SECOES_INICIAIS: Secao[] = [
  {
    id: "sec-1",
    titulo: "Competências Técnicas",
    descricao: "Avalie os conhecimentos específicos e a qualidade das entregas.",
    ordem: 1
  },
  {
    id: "sec-2",
    titulo: "Competências Comportamentais",
    descricao: "Avalie a postura profissional, relacionamento e comunicação.",
    ordem: 2
  }
];

const PERGUNTAS_INICIAIS: Pergunta[] = [
  {
    id: "perg-1",
    secao_id: "sec-1",
    texto: "Domínio técnico nas tarefas da função",
    tipo: "rate_5",
    opcoes: OPCOES_DEFAULT_RATE_5,
    ordem: 1
  },
  {
    id: "perg-2",
    secao_id: "sec-1",
    texto: "Cumpre os prazos acordados com qualidade?",
    tipo: "boolean",
    opcoes: OPCOES_DEFAULT_BOOLEAN,
    ordem: 2
  },
  {
    id: "perg-3",
    secao_id: "sec-2",
    texto: "Trabalho em equipe e cooperação",
    tipo: "rate_3",
    opcoes: OPCOES_DEFAULT_RATE_3,
    ordem: 1
  }
];

export default function AdminPerguntasPage() {
  const [secoes, setSecoes] = useState<Secao[]>([]);
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null);

  // Form State para Nova Seção
  const [novaSecaoTitulo, setNovaSecaoTitulo] = useState("");
  const [novaSecaoDescricao, setNovaSecaoDescricao] = useState("");
  const [mostrarModalSecao, setMostrarModalSecao] = useState(false);

  // Form State para Pergunta
  const [secaoSelecionadaId, setSecaoSelecionadaId] = useState("");
  const [textoPergunta, setTextoPergunta] = useState("");
  const [tipoPergunta, setTipoPergunta] = useState<TipoPergunta>("rate_5");
  const [opcoesCustomizadas, setOpcoesCustomizadas] = useState<Record<string, string>>(OPCOES_DEFAULT_RATE_5);

  useEffect(() => {
    carregarDados();
  }, []);

  const handleTipoChange = (novoTipo: TipoPergunta) => {
    setTipoPergunta(novoTipo);
    if (novoTipo === "rate_5") {
      setOpcoesCustomizadas(OPCOES_DEFAULT_RATE_5);
    } else if (novoTipo === "rate_3") {
      setOpcoesCustomizadas(OPCOES_DEFAULT_RATE_3);
    } else {
      setOpcoesCustomizadas(OPCOES_DEFAULT_BOOLEAN);
    }
  };

  const carregarDados = async () => {
    setCarregando(true);

    if (!isSupabaseConfigured) {
      const storedSecoes = localStorage.getItem("app_secoes");
      const storedPerguntas = localStorage.getItem("app_perguntas");

      const s = storedSecoes ? JSON.parse(storedSecoes) : SECOES_INICIAIS;
      const p = storedPerguntas ? JSON.parse(storedPerguntas) : PERGUNTAS_INICIAIS;

      if (!storedSecoes) localStorage.setItem("app_secoes", JSON.stringify(SECOES_INICIAIS));
      if (!storedPerguntas) localStorage.setItem("app_perguntas", JSON.stringify(PERGUNTAS_INICIAIS));

      setSecoes(s);
      setPerguntas(p);
      if (s.length > 0) setSecaoSelecionadaId(s[0].id);
      setCarregando(false);
      return;
    }

    try {
      const { data: dataSecoes, error: errSecoes } = await supabase
        .from("secoes")
        .select("*")
        .order("ordem", { ascending: true });

      const { data: dataPerguntas, error: errPerguntas } = await supabase
        .from("perguntas")
        .select("*")
        .order("ordem", { ascending: true });

      if (errSecoes || errPerguntas) {
        console.warn("Erro ao buscar do Supabase:", errSecoes || errPerguntas);
      } else {
        setSecoes(dataSecoes || []);
        setPerguntas(dataPerguntas || []);
        if (dataSecoes && dataSecoes.length > 0 && !secaoSelecionadaId) {
          setSecaoSelecionadaId(dataSecoes[0].id);
        }
      }
    } catch (e: any) {
      console.error(e);
    } finally {
      setCarregando(false);
    }
  };

  const salvarNovaSecao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaSecaoTitulo.trim()) return;

    const novaOrdem = secoes.length + 1;
    const novaSecao: Secao = {
      id: "sec-" + Date.now(),
      titulo: novaSecaoTitulo,
      descricao: novaSecaoDescricao,
      ordem: novaOrdem
    };

    if (!isSupabaseConfigured) {
      const novasSecoes = [...secoes, novaSecao];
      setSecoes(novasSecoes);
      localStorage.setItem("app_secoes", JSON.stringify(novasSecoes));
      setSecaoSelecionadaId(novaSecao.id);
      setNovaSecaoTitulo("");
      setNovaSecaoDescricao("");
      setMostrarModalSecao(false);
      setMensagem({ tipo: "sucesso", texto: "Seção criada com sucesso (modo local)!" });
      return;
    }

    try {
      const { data, error } = await supabase
        .from("secoes")
        .insert({
          titulo: novaSecaoTitulo,
          descricao: novaSecaoDescricao,
          ordem: novaOrdem
        })
        .select()
        .single();

      if (error) throw error;

      setSecoes([...secoes, data]);
      setSecaoSelecionadaId(data.id);
      setNovaSecaoTitulo("");
      setNovaSecaoDescricao("");
      setMostrarModalSecao(false);
      setMensagem({ tipo: "sucesso", texto: "Seção criada com sucesso no Supabase!" });
    } catch (err: any) {
      setMensagem({ tipo: "erro", texto: err.message || "Erro ao criar seção no Supabase." });
    }
  };

  const salvarPergunta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textoPergunta.trim()) return alert("Informe o texto da pergunta.");
    if (!secaoSelecionadaId) return alert("Crie ou selecione uma seção primeiro.");

    setSalvando(true);
    setMensagem(null);

    const perguntasDestaSecao = perguntas.filter((p) => p.secao_id === secaoSelecionadaId);
    const ordem = perguntasDestaSecao.length + 1;

    const novaPergunta: Pergunta = {
      id: "perg-" + Date.now(),
      secao_id: secaoSelecionadaId,
      texto: textoPergunta,
      tipo: tipoPergunta,
      opcoes: opcoesCustomizadas,
      ordem
    };

    if (!isSupabaseConfigured) {
      const novas = [...perguntas, novaPergunta];
      setPerguntas(novas);
      localStorage.setItem("app_perguntas", JSON.stringify(novas));
      setTextoPergunta("");
      setMensagem({ tipo: "sucesso", texto: "Pergunta cadastrada com sucesso (modo local)!" });
      setSalvando(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("perguntas")
        .insert({
          secao_id: secaoSelecionadaId,
          texto: textoPergunta,
          tipo: tipoPergunta,
          opcoes: opcoesCustomizadas,
          ordem
        })
        .select()
        .single();

      if (error) throw error;

      setPerguntas([...perguntas, data]);
      setTextoPergunta("");
      setMensagem({ tipo: "sucesso", texto: "Pergunta salva com sucesso no Supabase!" });
    } catch (err: any) {
      console.error(err);
      setMensagem({ tipo: "erro", texto: err.message || "Erro ao salvar pergunta no Supabase." });
    } finally {
      setSalvando(false);
    }
  };

  const excluirPergunta = async (id: string) => {
    if (!confirm("Tem certeza que deseja excluir esta pergunta?")) return;

    if (!isSupabaseConfigured) {
      const novas = perguntas.filter((p) => p.id !== id);
      setPerguntas(novas);
      localStorage.setItem("app_perguntas", JSON.stringify(novas));
      setMensagem({ tipo: "sucesso", texto: "Pergunta removida com sucesso (modo local)!" });
      return;
    }

    try {
      const { error } = await supabase.from("perguntas").delete().eq("id", id);
      if (error) throw error;
      setPerguntas(perguntas.filter((p) => p.id !== id));
      setMensagem({ tipo: "sucesso", texto: "Pergunta removida com sucesso!" });
    } catch (err: any) {
      setMensagem({ tipo: "erro", texto: err.message || "Erro ao remover pergunta." });
    }
  };

  return (
    <div className="space-y-8">
      {/* Banner Informativo se o Supabase não estiver conectado */}
      {!isSupabaseConfigured && (
        <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div>
            <p className="font-semibold flex items-center gap-1.5">
              <span>⚠️</span> Supabase não conectado (Modo Demonstração Local Ativo)
            </p>
            <p className="text-xs text-amber-700 mt-0.5">
              Você pode cadastrar e testar perguntas livremente agora. Para persistir na nuvem do Supabase, adicione as chaves em <code>.env.local</code>.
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

      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Gerenciamento de Perguntas</h1>
          <p className="text-sm text-slate-500 mt-1">
            Cadastre perguntas customizadas, selecione o tipo de escala e defina os textos de cada opção.
          </p>
        </div>

        <button
          onClick={() => setMostrarModalSecao(true)}
          className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-medium transition-colors"
        >
          + Nova Seção
        </button>
      </div>

      {mensagem && (
        <div
          className={`p-4 rounded-lg text-sm border flex items-center justify-between ${
            mensagem.tipo === "sucesso"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{mensagem.texto}</span>
          <button onClick={() => setMensagem(null)} className="font-bold ml-2">✕</button>
        </div>
      )}

      {/* Grid Principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Formulário de Cadastro */}
        <div className="lg:col-span-5 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-6">
          <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-3">
            Cadastrar Nova Pergunta
          </h2>

          <form onSubmit={salvarPergunta} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Seção de Agrupamento
              </label>
              {secoes.length === 0 ? (
                <div className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded border border-amber-200">
                  Nenhuma seção encontrada. Clique no botão <b>+ Nova Seção</b> acima para criar a primeira.
                </div>
              ) : (
                <select
                  value={secaoSelecionadaId}
                  onChange={(e) => setSecaoSelecionadaId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  {secoes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.titulo}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Texto da Pergunta
              </label>
              <textarea
                rows={2}
                value={textoPergunta}
                onChange={(e) => setTextoPergunta(e.target.value)}
                placeholder="Ex: Demonstra capacidade de resolver problemas complexos?"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                Tipo de Resposta
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleTipoChange("boolean")}
                  className={`p-2.5 rounded-lg border text-xs font-medium text-center transition-all ${
                    tipoPergunta === "boolean"
                      ? "bg-primary-600 text-white border-primary-600 shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Sim ou Não
                </button>

                <button
                  type="button"
                  onClick={() => handleTipoChange("rate_3")}
                  className={`p-2.5 rounded-lg border text-xs font-medium text-center transition-all ${
                    tipoPergunta === "rate_3"
                      ? "bg-primary-600 text-white border-primary-600 shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Escala (1 a 3)
                </button>

                <button
                  type="button"
                  onClick={() => handleTipoChange("rate_5")}
                  className={`p-2.5 rounded-lg border text-xs font-medium text-center transition-all ${
                    tipoPergunta === "rate_5"
                      ? "bg-primary-600 text-white border-primary-600 shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  Escala (1 a 5)
                </button>
              </div>
            </div>

            <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 space-y-3">
              <span className="block text-xs font-bold uppercase text-slate-600">
                Customizar Rótulo de Cada Opção
              </span>
              <p className="text-xs text-slate-500">
                Defina o nome que aparecerá para o usuário na avaliação:
              </p>

              <div className="space-y-2">
                {Object.keys(opcoesCustomizadas).map((chave) => (
                  <div key={chave} className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-600 w-12 text-right">
                      {chave}:
                    </span>
                    <input
                      type="text"
                      value={opcoesCustomizadas[chave] || ""}
                      onChange={(e) =>
                        setOpcoesCustomizadas({
                          ...opcoesCustomizadas,
                          [chave]: e.target.value
                        })
                      }
                      className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white focus:outline-none focus:ring-1 focus:ring-primary-500"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={salvando || secoes.length === 0}
              className="w-full py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-medium text-sm rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
            >
              {salvando && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />}
              Salvar Pergunta
            </button>
          </form>
        </div>

        {/* Lista de Perguntas por Seção */}
        <div className="lg:col-span-7 space-y-6">
          <h2 className="text-lg font-bold text-slate-900">Perguntas Existentes</h2>

          {carregando ? (
            <div className="text-sm text-slate-500">Carregando perguntas...</div>
          ) : secoes.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-sm">
              Nenhuma seção ou pergunta encontrada. Cadastre uma seção e sua primeira pergunta ao lado.
            </div>
          ) : (
            secoes.map((secao) => {
              const perguntasSecao = perguntas.filter((p) => p.secao_id === secao.id);
              return (
                <div key={secao.id} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                  <div className="bg-slate-100/75 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-slate-800 text-sm">{secao.titulo}</h3>
                      {secao.descricao && (
                        <p className="text-xs text-slate-500">{secao.descricao}</p>
                      )}
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 bg-slate-200 text-slate-700 rounded-full">
                      {perguntasSecao.length} {perguntasSecao.length === 1 ? "pergunta" : "perguntas"}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {perguntasSecao.length === 0 ? (
                      <div className="p-4 text-xs text-slate-400 italic">
                        Nenhuma pergunta cadastrada nesta seção ainda.
                      </div>
                    ) : (
                      perguntasSecao.map((p, idx) => (
                        <div key={p.id} className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/50 transition-colors">
                          <div className="space-y-1.5 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-slate-400">#{idx + 1}</span>
                              <span className="text-sm font-medium text-slate-800">{p.texto}</span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                              <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-primary-50 text-primary-700 border border-primary-200">
                                {p.tipo === "boolean" ? "Sim / Não" : p.tipo === "rate_3" ? "Rate 1-3" : "Rate 1-5"}
                              </span>

                              {Object.entries(p.opcoes || {}).map(([val, label]) => (
                                <span key={val} className="text-[11px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                                  {val}: <b>{label}</b>
                                </span>
                              ))}
                            </div>
                          </div>

                          <button
                            onClick={() => excluirPergunta(p.id)}
                            className="text-xs text-rose-600 hover:text-rose-800 p-1.5 hover:bg-rose-50 rounded transition-colors"
                            title="Excluir pergunta"
                          >
                            Excluir
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal Criar Seção */}
      {mostrarModalSecao && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Criar Nova Seção</h3>
            <form onSubmit={salvarNovaSecao} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Título da Seção
                </label>
                <input
                  type="text"
                  value={novaSecaoTitulo}
                  onChange={(e) => setNovaSecaoTitulo(e.target.value)}
                  placeholder="Ex: Trabalho em Equipe e Cultura"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Descrição (Opcional)
                </label>
                <textarea
                  rows={2}
                  value={novaSecaoDescricao}
                  onChange={(e) => setNovaSecaoDescricao(e.target.value)}
                  placeholder="Ex: Avalie como o colaborador coopera com o time..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMostrarModalSecao(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium"
                >
                  Criar Seção
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
