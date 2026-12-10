import type { Secao } from "@/types/database";

export const SETORES_PADRAO = [
  "Psicologia",
  "Fonoaudiologia",
  "Terapia Ocupacional",
  "Administrativo",
  "Serviços Gerais"
];

export const OPCOES_DEFAULT_RATE_5 = {
  "1": "Péssimo",
  "2": "Ruim",
  "3": "Regular",
  "4": "Bom",
  "5": "Ótimo"
};

export const OPCOES_DEFAULT_RATE_3 = {
  "1": "Abaixo do Esperado",
  "2": "Atende ao Esperado",
  "3": "Supera o Esperado"
};

export const OPCOES_DEFAULT_BOOLEAN = {
  "true": "Sim",
  "false": "Não"
};

export const SECOES_INICIAIS_MOCK: Secao[] = [
  {
    id: "sec-1",
    titulo: "Competências Técnicas",
    descricao: "Avalie os conhecimentos específicos e a qualidade das entregas.",
    ordem: 1,
    perguntas: [
      {
        id: "perg-1",
        secao_id: "sec-1",
        texto: "Domínio técnico nas tarefas da função",
        tipo: "rate_5" as const,
        opcoes: OPCOES_DEFAULT_RATE_5,
        ordem: 1
      },
      {
        id: "perg-2",
        secao_id: "sec-1",
        texto: "Cumpre os prazos acordados com qualidade?",
        tipo: "boolean" as const,
        opcoes: OPCOES_DEFAULT_BOOLEAN,
        ordem: 2
      }
    ]
  },
  {
    id: "sec-2",
    titulo: "Competências Comportamentais",
    descricao: "Avalie a postura profissional, relacionamento e comunicação.",
    ordem: 2,
    perguntas: [
      {
        id: "perg-3",
        secao_id: "sec-2",
        texto: "Trabalho em equipe e cooperação",
        tipo: "rate_3" as const,
        opcoes: OPCOES_DEFAULT_RATE_3,
        ordem: 1
      }
    ]
  }
];

