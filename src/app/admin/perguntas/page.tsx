"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
  OPCOES_DEFAULT_RATE_5,
  OPCOES_DEFAULT_RATE_3,
  OPCOES_DEFAULT_BOOLEAN,
  MODELOS_INICIAIS_MOCK,
  SECOES_INICIAIS_MOCK
} from "@/lib/constants";
import type { ModeloAvaliacao, Secao, Pergunta, TipoPergunta } from "@/types/database";

export default function AdminPerguntasPage() {
  const [modelos, setModelos] = useState<ModeloAvaliacao[]>([]);
  const [modeloSelecionadoId, setModeloSelecionadoId] = useState<string>("");
  const [secoes, setSecoes] = useState<Secao[]>([]);
  const [perguntas, setPerguntas] = useState<Pergunta[]>([]);

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: "sucesso" | "erro"; texto: string } | null>(null);

  // Form State para Novo Modelo
  const [mostrarModalModelo, setMostrarModalModelo] = useState(false);
  const [novoModeloNome, setNovoModeloNome] = useState("");
  const [novoModeloDescricao, setNovoModeloDescricao] = useState("");
  const [clonarModeloOrigemId, setClonarModeloOrigemId] = useState<string>("");

  // Modal para Criar Nova Versão ao tentar excluir pergunta com respostas
  const [mostrarModalVersao, setMostrarModalVersao] = useState(false);
  const [perguntaParaExcluir, setPerguntaParaExcluir] = useState<Pergunta | null>(null);
  const [totalRespostasPergunta, setTotalRespostasPergunta] = useState<number>(0);
  const [nomeNovaVersao, setNomeNovaVersao] = useState("");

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
    carregarModelos();
  }, []);

  useEffect(() => {
    if (modeloSelecionadoId) {
      carregarSecoesEPerguntas(modeloSelecionadoId);
    }
  }, [modeloSelecionadoId]);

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

  const carregarModelos = async () => {
    setCarregando(true);

    if (!isSupabaseConfigured) {
      const storedModelos = localStorage.getItem("app_modelos");
      let m: ModeloAvaliacao[] = storedModelos ? JSON.parse(storedModelos) : MODELOS_INICIAIS_MOCK;

      if (!storedModelos) {
        localStorage.setItem("app_modelos", JSON.stringify(MODELOS_INICIAIS_MOCK));
      }

      setModelos(m);
      if (m.length > 0 && !modeloSelecionadoId) {
        setModeloSelecionadoId(m[0].id);
      }
      setCarregando(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from("modelos_avaliacao")
        .select("*")
        .order("created_at", { ascending: true });

      if (error) {
        console.warn("Erro ao buscar modelos:", error);
      } else if (data && data.length > 0) {
        setModelos(data);
        if (!modeloSelecionadoId || !data.some((item) => item.id === modeloSelecionadoId)) {
          setModeloSelecionadoId(data[0].id);
        }
      } else {
        // Se ainda não existir nenhum modelo no banco, cria o modelo inicial
        const { data: novoData, error: novoErr } = await supabase
          .from("modelos_avaliacao")
          .insert({
            nome: "Avaliação Padrão",
            descricao: "Modelo principal de avaliação de desempenho",
            ativo: true
          })
          .select()
          .single();

        if (!novoErr && novoData) {
          setModelos([novoData]);
          setModeloSelecionadoId(novoData.id);
        }
      }
    } catch (e: any) {
      console.error(e);
    } finally {
      setCarregando(false);
    }
  };

  const carregarSecoesEPerguntas = async (modId: string) => {
    if (!isSupabaseConfigured) {
      const storedSecoes = localStorage.getItem("app_secoes");
      const storedPerguntas = localStorage.getItem("app_perguntas");

      let allSecoes: Secao[] = storedSecoes ? JSON.parse(storedSecoes) : SECOES_INICIAIS_MOCK;
      let allPerguntas: Pergunta[] = storedPerguntas
        ? JSON.parse(storedPerguntas)
        : SECOES_INICIAIS_MOCK.flatMap((s) => s.perguntas || []);

      const secoesFiltradas = allSecoes.filter((s) => !s.modelo_id || s.modelo_id === modId);
      const secoesIds = new Set(secoesFiltradas.map((s) => s.id));
      const perguntasFiltradas = allPerguntas.filter((p) => secoesIds.has(p.secao_id));

      setSecoes(secoesFiltradas);
      setPerguntas(perguntasFiltradas);
      if (secoesFiltradas.length > 0) {
        setSecaoSelecionadaId(secoesFiltradas[0].id);
      } else {
        setSecaoSelecionadaId("");
      }
      return;
    }

    try {
      const { data: dataSecoes, error: errSecoes } = await supabase
        .from("secoes")
        .select("*")
        .eq("modelo_id", modId)
        .order("ordem", { ascending: true });

      if (errSecoes) throw errSecoes;

      const secoesList = dataSecoes || [];
      setSecoes(secoesList);

      if (secoesList.length > 0) {
        setSecaoSelecionadaId(secoesList[0].id);
        const secoesIds = secoesList.map((s) => s.id);

        const { data: dataPerguntas, error: errPerguntas } = await supabase
          .from("perguntas")
          .select("*")
          .in("secao_id", secoesIds)
          .order("ordem", { ascending: true });

        if (errPerguntas) throw errPerguntas;
        setPerguntas(dataPerguntas || []);
      } else {
        setSecaoSelecionadaId("");
        setPerguntas([]);
      }
    } catch (e: any) {
      console.error(e);
      setMensagem({ tipo: "erro", texto: "Erro ao carregar seções e perguntas do modelo." });
    }
  };

  const salvarNovoModelo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novoModeloNome.trim()) return;

    setSalvando(true);
    setMensagem(null);

    const novoId = "mod-" + Date.now();
    const novoModelo: ModeloAvaliacao = {
      id: novoId,
      nome: novoModeloNome.trim(),
      descricao: novoModeloDescricao.trim() || null,
      ativo: true,
      created_at: new Date().toISOString()
    };

    if (!isSupabaseConfigured) {
      let novasSecoes: Secao[] = [];
      let novasPerguntas: Pergunta[] = [];

      // Se optou por clonar de outro modelo
      if (clonarModeloOrigemId) {
        const storedSecoes: Secao[] = JSON.parse(localStorage.getItem("app_secoes") || "[]");
        const storedPerguntas: Pergunta[] = JSON.parse(localStorage.getItem("app_perguntas") || "[]");

        const secoesOrigem = storedSecoes.filter((s) => s.modelo_id === clonarModeloOrigemId);
        secoesOrigem.forEach((so, idx) => {
          const newSecId = `sec-clone-${Date.now()}-${idx}`;
          novasSecoes.push({
            ...so,
            id: newSecId,
            modelo_id: novoId
          });

          const perguntasOrigem = storedPerguntas.filter((p) => p.secao_id === so.id);
          perguntasOrigem.forEach((po, pidx) => {
            novasPerguntas.push({
              ...po,
              id: `perg-clone-${Date.now()}-${idx}-${pidx}`,
              secao_id: newSecId
            });
          });
        });

        localStorage.setItem("app_secoes", JSON.stringify([...storedSecoes, ...novasSecoes]));
        localStorage.setItem("app_perguntas", JSON.stringify([...storedPerguntas, ...novasPerguntas]));
      }

      const novos = [...modelos, novoModelo];
      setModelos(novos);
      localStorage.setItem("app_modelos", JSON.stringify(novos));
      setModeloSelecionadoId(novoId);
      setMostrarModalModelo(false);
      setNovoModeloNome("");
      setNovoModeloDescricao("");
      setClonarModeloOrigemId("");
      setMensagem({ tipo: "sucesso", texto: "Novo modelo criado com sucesso!" });
      setSalvando(false);
      return;
    }

    try {
      const { data: modeloData, error: errModelo } = await supabase
        .from("modelos_avaliacao")
        .insert({
          nome: novoModeloNome.trim(),
          descricao: novoModeloDescricao.trim() || null,
          ativo: true
        })
        .select()
        .single();

      if (errModelo) throw errModelo;

      // Se optou por clonar
      if (clonarModeloOrigemId) {
        const { data: secoesOrigem } = await supabase
          .from("secoes")
          .select("*")
          .eq("modelo_id", clonarModeloOrigemId)
          .order("ordem", { ascending: true });

        if (secoesOrigem && secoesOrigem.length > 0) {
          for (const so of secoesOrigem) {
            const { data: novaSecao, error: errSec } = await supabase
              .from("secoes")
              .insert({
                modelo_id: modeloData.id,
                titulo: so.titulo,
                descricao: so.descricao,
                ordem: so.ordem
              })
              .select()
              .single();

            if (!errSec && novaSecao) {
              const { data: perguntasOrigem } = await supabase
                .from("perguntas")
                .select("*")
                .eq("secao_id", so.id)
                .order("ordem", { ascending: true });

              if (perguntasOrigem && perguntasOrigem.length > 0) {
                const perguntasParaInserir = perguntasOrigem.map((po) => ({
                  secao_id: novaSecao.id,
                  texto: po.texto,
                  tipo: po.tipo,
                  opcoes: po.opcoes,
                  ordem: po.ordem
                }));

                await supabase.from("perguntas").insert(perguntasParaInserir);
              }
            }
          }
        }
      }

      setModelos([...modelos, modeloData]);
      setModeloSelecionadoId(modeloData.id);
      setMostrarModalModelo(false);
      setNovoModeloNome("");
      setNovoModeloDescricao("");
      setClonarModeloOrigemId("");
      setMensagem({ tipo: "sucesso", texto: `Modelo "${modeloData.nome}" criado com sucesso!` });
    } catch (err: any) {
      console.error(err);
      setMensagem({ tipo: "erro", texto: err.message || "Erro ao criar novo modelo." });
    } finally {
      setSalvando(false);
    }
  };

  const salvarNovaSecao = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaSecaoTitulo.trim() || !modeloSelecionadoId) return;

    const novaOrdem = secoes.length + 1;
    const novaSecao: Secao = {
      id: "sec-" + Date.now(),
      modelo_id: modeloSelecionadoId,
      titulo: novaSecaoTitulo,
      descricao: novaSecaoDescricao,
      ordem: novaOrdem
    };

    if (!isSupabaseConfigured) {
      const storedSecoes = JSON.parse(localStorage.getItem("app_secoes") || "[]");
      const novasSecoes = [...storedSecoes, novaSecao];
      localStorage.setItem("app_secoes", JSON.stringify(novasSecoes));
      setSecoes([...secoes, novaSecao]);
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
          modelo_id: modeloSelecionadoId,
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
      const storedPerguntas = JSON.parse(localStorage.getItem("app_perguntas") || "[]");
      const novas = [...storedPerguntas, novaPergunta];
      localStorage.setItem("app_perguntas", JSON.stringify(novas));
      setPerguntas([...perguntas, novaPergunta]);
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

  // Processo seguro de exclusão de pergunta
  const iniciarExclusaoPergunta = async (pergunta: Pergunta) => {
    if (!isSupabaseConfigured) {
      // No modo local, checa se tem respostas
      const salvas = JSON.parse(localStorage.getItem("app_avaliacoes") || "[]");
      const respostasComEssaPergunta = salvas.filter(
        (av: any) => av.respostas && av.respostas[pergunta.id] !== undefined
      );

      if (respostasComEssaPergunta.length === 0) {
        if (!confirm("Tem certeza que deseja excluir esta pergunta?")) return;
        const storedPerguntas: Pergunta[] = JSON.parse(localStorage.getItem("app_perguntas") || "[]");
        const novas = storedPerguntas.filter((p) => p.id !== pergunta.id);
        localStorage.setItem("app_perguntas", JSON.stringify(novas));
        setPerguntas(perguntas.filter((p) => p.id !== pergunta.id));
        setMensagem({ tipo: "sucesso", texto: "Pergunta removida com sucesso!" });
        return;
      }

      // Já tem respostas -> Abre modal para criar nova versão
      const modeloAtual = modelos.find((m) => m.id === modeloSelecionadoId);
      setPerguntaParaExcluir(pergunta);
      setTotalRespostasPergunta(respostasComEssaPergunta.length);
      setNomeNovaVersao(`${modeloAtual?.nome || "Avaliação"} (Revisada)`);
      setMostrarModalVersao(true);
      return;
    }

    // Modo Supabase: Verificar quantas respostas existem vinculadas a esta pergunta
    try {
      const { count, error } = await supabase
        .from("respostas")
        .select("id", { count: "exact", head: true })
        .eq("pergunta_id", pergunta.id);

      if (error) throw error;

      const total = count || 0;

      if (total === 0) {
        // Nenhuma resposta vinculada: pode excluir diretamente com segurança!
        if (!confirm("Tem certeza que deseja excluir esta pergunta?")) return;

        const { error: delErr } = await supabase.from("perguntas").delete().eq("id", pergunta.id);
        if (delErr) throw delErr;

        setPerguntas(perguntas.filter((p) => p.id !== pergunta.id));
        setMensagem({ tipo: "sucesso", texto: "Pergunta removida com sucesso!" });
      } else {
        // Existem respostas: não pode deletar sem violar FK e perder integridade histórica!
        const modeloAtual = modelos.find((m) => m.id === modeloSelecionadoId);
        setPerguntaParaExcluir(pergunta);
        setTotalRespostasPergunta(total);
        setNomeNovaVersao(`${modeloAtual?.nome || "Avaliação"} (Revisada)`);
        setMostrarModalVersao(true);
      }
    } catch (e: any) {
      console.error(e);
      setMensagem({ tipo: "erro", texto: e.message || "Erro ao verificar respostas da pergunta." });
    }
  };

  // Confirmar criação de nova versão sem a pergunta selecionada
  const confirmarCriacaoNovaVersaoSemPergunta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!perguntaParaExcluir || !nomeNovaVersao.trim()) return;

    setSalvando(true);
    setMensagem(null);

    const modeloAtual = modelos.find((m) => m.id === modeloSelecionadoId);

    if (!isSupabaseConfigured) {
      const novoId = "mod-" + Date.now();
      const novoModelo: ModeloAvaliacao = {
        id: novoId,
        nome: nomeNovaVersao.trim(),
        descricao: modeloAtual?.descricao || null,
        ativo: true,
        created_at: new Date().toISOString()
      };

      const storedSecoes: Secao[] = JSON.parse(localStorage.getItem("app_secoes") || "[]");
      const storedPerguntas: Pergunta[] = JSON.parse(localStorage.getItem("app_perguntas") || "[]");

      const novasSecoes: Secao[] = [];
      const novasPerguntas: Pergunta[] = [];

      secoes.forEach((s, sIdx) => {
        const novaSecId = `sec-clone-${Date.now()}-${sIdx}`;
        novasSecoes.push({
          ...s,
          id: novaSecId,
          modelo_id: novoId
        });

        const pergsDaSecao = perguntas.filter(
          (p) => p.secao_id === s.id && p.id !== perguntaParaExcluir.id
        );

        pergsDaSecao.forEach((p, pIdx) => {
          novasPerguntas.push({
            ...p,
            id: `perg-clone-${Date.now()}-${sIdx}-${pIdx}`,
            secao_id: novaSecId
          });
        });
      });

      localStorage.setItem("app_modelos", JSON.stringify([...modelos, novoModelo]));
      localStorage.setItem("app_secoes", JSON.stringify([...storedSecoes, ...novasSecoes]));
      localStorage.setItem("app_perguntas", JSON.stringify([...storedPerguntas, ...novasPerguntas]));

      setModelos([...modelos, novoModelo]);
      setModeloSelecionadoId(novoId);
      setMostrarModalVersao(false);
      setPerguntaParaExcluir(null);
      setMensagem({
        tipo: "sucesso",
        texto: `Nova versão "${novoModelo.nome}" criada com sucesso sem a pergunta!`
      });
      setSalvando(false);
      return;
    }

    try {
      // 1. Criar novo modelo
      const { data: novoModelo, error: errMod } = await supabase
        .from("modelos_avaliacao")
        .insert({
          nome: nomeNovaVersao.trim(),
          descricao: modeloAtual?.descricao || null,
          ativo: true
        })
        .select()
        .single();

      if (errMod) throw errMod;

      // 2. Clonar todas as seções e perguntas (exceto a excluída)
      for (const s of secoes) {
        const { data: novaSecao, error: errSec } = await supabase
          .from("secoes")
          .insert({
            modelo_id: novoModelo.id,
            titulo: s.titulo,
            descricao: s.descricao,
            ordem: s.ordem
          })
          .select()
          .single();

        if (errSec) throw errSec;

        const perguntasDestaSecao = perguntas.filter(
          (p) => p.secao_id === s.id && p.id !== perguntaParaExcluir.id
        );

        if (perguntasDestaSecao.length > 0) {
          const perguntasPayload = perguntasDestaSecao.map((p) => ({
            secao_id: novaSecao.id,
            texto: p.texto,
            tipo: p.tipo,
            opcoes: p.opcoes,
            ordem: p.ordem
          }));

          const { error: errPerg } = await supabase.from("perguntas").insert(perguntasPayload);
          if (errPerg) throw errPerg;
        }
      }

      setModelos([...modelos, novoModelo]);
      setModeloSelecionadoId(novoModelo.id);
      setMostrarModalVersao(false);
      setPerguntaParaExcluir(null);
      setMensagem({
        tipo: "sucesso",
        texto: `Novo modelo de avaliação "${novoModelo.nome}" gerado com sucesso sem a pergunta!`
      });
    } catch (e: any) {
      console.error(e);
      setMensagem({ tipo: "erro", texto: e.message || "Erro ao gerar nova versão do modelo." });
    } finally {
      setSalvando(false);
    }
  };

  const toggleAtivoModelo = async (id: string, ativoAtual: boolean) => {
    if (!isSupabaseConfigured) {
      const novos = modelos.map((m) => (m.id === id ? { ...m, ativo: !ativoAtual } : m));
      setModelos(novos);
      localStorage.setItem("app_modelos", JSON.stringify(novos));
      return;
    }

    try {
      const { error } = await supabase
        .from("modelos_avaliacao")
        .update({ ativo: !ativoAtual })
        .eq("id", id);

      if (error) throw error;
      setModelos(modelos.map((m) => (m.id === id ? { ...m, ativo: !ativoAtual } : m)));
    } catch (e: any) {
      setMensagem({ tipo: "erro", texto: "Erro ao atualizar status do modelo." });
    }
  };

  const modeloAtual = modelos.find((m) => m.id === modeloSelecionadoId);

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
              Você pode gerenciar modelos e perguntas livremente. Para persistir na nuvem do Supabase, adicione as credenciais no arquivo <code>.env.local</code> e execute a migração SQL.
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
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Modelos e Perguntas de Avaliação</h1>
          <p className="text-sm text-slate-500 mt-1">
            Gerencie diferentes tipos e versões de avaliação com controle total de integridade histórica.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setClonarModeloOrigemId(modeloSelecionadoId);
              setNovoModeloNome(modeloAtual ? `${modeloAtual.nome} (Nova Versão)` : "");
              setNovoModeloDescricao(modeloAtual?.descricao || "");
              setMostrarModalModelo(true);
            }}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
            title="Clonar o modelo atual para criar uma nova versão com outro nome"
          >
            <span>📋</span> Duplicar como Nova Versão
          </button>

          <button
            onClick={() => {
              setClonarModeloOrigemId("");
              setNovoModeloNome("");
              setNovoModeloDescricao("");
              setMostrarModalModelo(true);
            }}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
          >
            <span>+</span> Novo Tipo de Avaliação
          </button>
        </div>
      </div>

      {mensagem && (
        <div
          className={`p-4 rounded-lg text-sm border flex items-center justify-between shadow-sm ${
            mensagem.tipo === "sucesso"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          <span>{mensagem.texto}</span>
          <button onClick={() => setMensagem(null)} className="font-bold ml-2">✕</button>
        </div>
      )}

      {/* Seletor de Modelo / Versão de Avaliação */}
      <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center font-bold text-lg">
            📝
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Modelo Ativo Selecionado:
              </label>
              {modeloAtual && (
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                    modeloAtual.ativo
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                      : "bg-slate-100 text-slate-600 border border-slate-200"
                  }`}
                >
                  {modeloAtual.ativo ? "Disponível para Avaliações" : "Inativo / Arquivado"}
                </span>
              )}
            </div>

            <div className="mt-1 flex items-center gap-3">
              <select
                value={modeloSelecionadoId}
                onChange={(e) => setModeloSelecionadoId(e.target.value)}
                className="font-bold text-slate-900 text-base bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-primary-500 max-w-md"
              >
                {modelos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome} {!m.ativo ? "(Inativo)" : ""}
                  </option>
                ))}
              </select>

              {modeloAtual && (
                <button
                  type="button"
                  onClick={() => toggleAtivoModelo(modeloAtual.id, modeloAtual.ativo)}
                  className="text-xs text-slate-500 hover:text-slate-800 underline underline-offset-2"
                >
                  {modeloAtual.ativo ? "Desativar este modelo" : "Ativar este modelo"}
                </button>
              )}
            </div>
            {modeloAtual?.descricao && (
              <p className="text-xs text-slate-500 mt-1">{modeloAtual.descricao}</p>
            )}
          </div>
        </div>

        <button
          onClick={() => setMostrarModalSecao(true)}
          className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium transition-colors shadow-sm self-start md:self-auto"
        >
          + Adicionar Seção neste Modelo
        </button>
      </div>

      {/* Grid Principal */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Formulário de Cadastro de Perguntas */}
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
                  Nenhuma seção encontrada neste modelo. Clique em <b>+ Adicionar Seção neste Modelo</b> acima.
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
                placeholder="Ex: Demonstra capacidade de resolver problemas com proatividade?"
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
                Defina o nome exibido ao avaliador no formulário:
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
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900">Perguntas do Modelo</h2>
            <span className="text-xs text-slate-500">
              Total: {perguntas.length} {perguntas.length === 1 ? "pergunta" : "perguntas"}
            </span>
          </div>

          {carregando ? (
            <div className="text-sm text-slate-500">Carregando perguntas do modelo...</div>
          ) : secoes.length === 0 ? (
            <div className="p-8 text-center bg-white rounded-xl border border-slate-200 text-slate-500 text-sm">
              Nenhuma seção ou pergunta encontrada neste modelo. Cadastre uma seção para começar.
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
                            type="button"
                            onClick={() => iniciarExclusaoPergunta(p)}
                            className="text-xs text-rose-600 hover:text-rose-800 p-1.5 hover:bg-rose-50 rounded transition-colors font-medium"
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

      {/* Modal Criar / Duplicar Modelo */}
      {mostrarModalModelo && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">
              {clonarModeloOrigemId ? "Duplicar Modelo como Nova Versão" : "Criar Novo Tipo de Avaliação"}
            </h3>
            <p className="text-xs text-slate-500">
              {clonarModeloOrigemId
                ? "Será criada uma cópia com todas as seções e perguntas atuais para que você possa alterar sem afetar o histórico."
                : "Defina o nome que identificará este formulário no sistema."}
            </p>

            <form onSubmit={salvarNovoModelo} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-600 mb-1">
                  Nome do Modelo / Versão
                </label>
                <input
                  type="text"
                  value={novoModeloNome}
                  onChange={(e) => setNovoModeloNome(e.target.value)}
                  placeholder="Ex: Avaliação Operacional 2026, Avaliação de Liderança..."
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
                  value={novoModeloDescricao}
                  onChange={(e) => setNovoModeloDescricao(e.target.value)}
                  placeholder="Ex: Formulário específico para equipe de atendimento..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMostrarModalModelo(false)}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium flex items-center gap-1.5"
                >
                  {salvando && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  Criar Modelo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Inteligente: Criar Nova Versão sem a Pergunta Respondida */}
      {mostrarModalVersao && perguntaParaExcluir && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full p-6 space-y-4 border border-slate-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-bold text-lg flex-shrink-0">
                ⚠️
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Pergunta com Histórico de Respostas
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Esta pergunta já foi respondida em <b>{totalRespostasPergunta} avaliação(ões)</b> registrada(s). Para manter a integridade dos dados passados, criaremos automaticamente um <b>novo modelo/versão</b> sem esta pergunta.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs text-slate-700 space-y-1">
              <span className="font-semibold text-slate-500 uppercase block">Pergunta a ser removida:</span>
              <p className="font-medium text-slate-900">"{perguntaParaExcluir.texto}"</p>
            </div>

            <form onSubmit={confirmarCriacaoNovaVersaoSemPergunta} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-semibold uppercase text-slate-700 mb-1">
                  Nome do Novo Modelo de Avaliação:
                </label>
                <input
                  type="text"
                  value={nomeNovaVersao}
                  onChange={(e) => setNomeNovaVersao(e.target.value)}
                  placeholder="Ex: Avaliação Geral 2026.2"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary-500"
                  required
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Dê um nome claro para que os avaliadores saibam qual modelo utilizar.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setMostrarModalVersao(false);
                    setPerguntaParaExcluir(null);
                  }}
                  className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="px-4 py-2 bg-primary-600 hover:bg-primary-700 text-white rounded-lg text-sm font-medium flex items-center gap-1.5 shadow-sm"
                >
                  {salvando && <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />}
                  Criar Nova Versão sem a Pergunta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Criar Seção */}
      {mostrarModalSecao && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">Criar Nova Seção</h3>
            <p className="text-xs text-slate-500">
              Esta seção será adicionada ao modelo <b>{modeloAtual?.nome}</b>.
            </p>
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
