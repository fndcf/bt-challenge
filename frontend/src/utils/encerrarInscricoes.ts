/**
 * Quantos inscritos cada formato precisa para fechar as inscrições.
 *
 * Cópia da regra do backend (utils/encerrarInscricoes.ts), que é quem decide:
 * aqui serve para travar o botão e explicar o motivo antes de tentar.
 */

import { Etapa, FormatoEtapa, Inscricao } from "@/types/etapa";
import { GeneroJogador } from "@/types/jogador";

export interface InscritosParaEncerrar {
  formato?: FormatoEtapa;
  totalInscritos: number;
  varianteSuperX?: number;
  varianteTeams?: number;
  /** Só em etapa mista que divide as vagas por gênero */
  masculinos?: number;
  femininos?: number;
}

/** "8 ou 12" — os múltiplos válidos em volta do total */
const proximosValidos = (total: number, multiplo: number, minimo: number) => {
  const abaixo = Math.floor(total / multiplo) * multiplo;
  const acima = Math.ceil(total / multiplo) * multiplo;
  return abaixo >= minimo ? `${abaixo} ou ${acima}` : `${acima}`;
};

/**
 * @returns O motivo de não poder encerrar, ou null se pode
 */
export const validarInscritosParaEncerrar = (
  etapa: InscritosParaEncerrar
): string | null => {
  const total = etapa.totalInscritos;
  const atual = `Inscritos: ${total}.`;

  switch (etapa.formato) {
    case FormatoEtapa.SUPER_X: {
      const variante = etapa.varianteSuperX || 8;
      if (total !== variante) {
        return `Super ${variante} precisa de exatamente ${variante} jogadores inscritos. ${atual}`;
      }
      break;
    }

    case FormatoEtapa.REI_DA_PRAIA:
      if (total < 8) {
        return `Rei da Praia precisa de no mínimo 8 jogadores inscritos. ${atual}`;
      }
      if (total % 4 !== 0) {
        return (
          `Rei da Praia precisa de um número de jogadores múltiplo de 4. ${atual} ` +
          `Válidos: ${proximosValidos(total, 4, 8)}.`
        );
      }
      break;

    case FormatoEtapa.TEAMS: {
      const variante = etapa.varianteTeams || 4;
      if (total < variante * 2) {
        return `Teams ${variante} precisa de no mínimo ${variante * 2} jogadores inscritos (2 equipes). ${atual}`;
      }
      if (total % variante !== 0) {
        return (
          `Teams ${variante} precisa de um número de jogadores múltiplo de ${variante}. ${atual} ` +
          `Válidos: ${proximosValidos(total, variante, variante * 2)}.`
        );
      }
      break;
    }

    default:
      if (total < 4) {
        return `Dupla Fixa precisa de no mínimo 4 jogadores inscritos. ${atual}`;
      }
      if (total % 2 !== 0) {
        return `Dupla Fixa precisa de um número par de jogadores. ${atual}`;
      }
  }

  const { masculinos, femininos } = etapa;
  if (
    masculinos !== undefined &&
    femininos !== undefined &&
    masculinos !== femininos
  ) {
    return (
      `Etapa mista precisa do mesmo número de homens e mulheres. ` +
      `Inscritos: ${masculinos} masculino(s) e ${femininos} feminina(s).`
    );
  }

  return null;
};

/** Dupla Fixa e Teams mistos dividem as vagas: 1 homem + 1 mulher */
const divideVagasPorGenero = (etapa: Pick<Etapa, "formato" | "genero">) =>
  etapa.genero === GeneroJogador.MISTO &&
  etapa.formato !== FormatoEtapa.REI_DA_PRAIA &&
  etapa.formato !== FormatoEtapa.SUPER_X;

/**
 * Motivo para a etapa ainda não poder fechar as inscrições, ou null.
 * Sem a lista de inscrições, a conta de gênero da etapa mista fica para o
 * backend.
 */
export const motivoParaNaoEncerrar = (
  etapa: Pick<
    Etapa,
    "formato" | "genero" | "totalInscritos" | "varianteSuperX" | "varianteTeams"
  >,
  inscricoes?: Pick<Inscricao, "jogadorGenero" | "status">[]
): string | null => {
  const confirmadas = inscricoes?.filter((i) => i.status !== "cancelada");
  const contar = (genero: GeneroJogador) =>
    confirmadas?.filter((i) => i.jogadorGenero === genero).length ?? 0;

  return validarInscritosParaEncerrar({
    formato: etapa.formato,
    totalInscritos: etapa.totalInscritos,
    varianteSuperX: etapa.varianteSuperX,
    varianteTeams: etapa.varianteTeams,
    ...(confirmadas &&
      divideVagasPorGenero(etapa) && {
        masculinos: contar(GeneroJogador.MASCULINO),
        femininos: contar(GeneroJogador.FEMININO),
      }),
  });
};
