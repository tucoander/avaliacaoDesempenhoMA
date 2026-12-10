export type TipoPergunta = 'boolean' | 'rate_5' | 'rate_3';

export type OpcoesPergunta = Record<string, string>;

export interface Secao {
  id: string;
  titulo: string;
  descricao?: string | null;
  ordem: number;
  created_at?: string;
  perguntas?: Pergunta[];
}

export interface Pergunta {
  id: string;
  secao_id: string;
  texto: string;
  tipo: TipoPergunta;
  opcoes: OpcoesPergunta;
  ordem: number;
  created_at?: string;
}

export interface Avaliacao {
  id?: string;
  gestor: string;
  colaborador: string;
  setor: string;
  data: string;
  pontos_fortes?: string;
  oportunidades?: string;
  plano_desenvolvimento?: string;
  comentarios_gestor?: string;
  comentarios_colaborador?: string;
  created_at?: string;
}

export interface Resposta {
  id?: string;
  avaliacao_id?: string;
  pergunta_id: string;
  valor: string;
  created_at?: string;
}
