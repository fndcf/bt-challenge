/**
 * Cabeças de chave na formação manual de duplas (Dupla Fixa)
 */

import { BadRequestError } from "./errors";
import { calcularDistribuicaoGrupos } from "./torneioUtils";

/** Dupla montada pelo organizador; cabecaDeChave = ordem (1, 2...) */
export interface FormacaoDupla {
  jogador1Id: string;
  jogador2Id: string;
  cabecaDeChave?: number;
}

/**
 * Duplas cabeça de chave, na ordem escolhida. Uma por grupo: cada uma fica
 * num grupo diferente (a 1ª no Grupo A, a 2ª no B...).
 *
 * @throws BadRequestError se passar do número de grupos, repetir a ordem
 *   ou a etapa for de grupo único
 */
export function ordenarCabecasDeChave(
  formacoes: FormacaoDupla[],
  grupoUnico?: boolean
): FormacaoDupla[] {
  const cabecas = formacoes.filter((f) => f.cabecaDeChave !== undefined);
  if (cabecas.length === 0) return [];

  if (grupoUnico) {
    throw new BadRequestError(
      "Etapa de grupo único não tem cabeça de chave: todas as duplas jogam juntas"
    );
  }

  const qtdGrupos = calcularDistribuicaoGrupos(formacoes.length).length;
  if (cabecas.length > qtdGrupos) {
    throw new BadRequestError(
      `Máximo de ${qtdGrupos} cabeça(s) de chave: uma por grupo`
    );
  }

  const ordens = cabecas.map((f) => f.cabecaDeChave!);
  if (
    new Set(ordens).size !== ordens.length ||
    ordens.some((o) => !Number.isInteger(o) || o < 1)
  ) {
    throw new BadRequestError("Ordem das cabeças de chave inválida");
  }

  return [...cabecas].sort((a, b) => a.cabecaDeChave! - b.cabecaDeChave!);
}
