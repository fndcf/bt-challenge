/**
 * Cabeças de chave na formação manual de duplas (ordenarCabecasDeChave)
 */

import {
  FormacaoDupla,
  ordenarCabecasDeChave,
} from "../../utils/cabecasDuplaManual";
import { BadRequestError } from "../../utils/errors";

/** n duplas; cabecas = ordem de cada dupla cabeça, por posição */
const formacoes = (n: number, cabecas: Record<number, number> = {}): FormacaoDupla[] =>
  Array.from({ length: n }, (_, i) => ({
    jogador1Id: `a${i}`,
    jogador2Id: `b${i}`,
    ...(cabecas[i] !== undefined && { cabecaDeChave: cabecas[i] }),
  }));

describe("ordenarCabecasDeChave", () => {
  it("sem cabeças, não há o que ordenar", () => {
    expect(ordenarCabecasDeChave(formacoes(9))).toEqual([]);
  });

  it("devolve as duplas cabeça na ordem escolhida", () => {
    // 9 duplas = 3 grupos de 3
    const cabecas = ordenarCabecasDeChave(formacoes(9, { 5: 2, 1: 1, 7: 3 }));
    expect(cabecas.map((c) => c.jogador1Id)).toEqual(["a1", "a5", "a7"]);
  });

  it.each([
    [9, 3], // 3+3+3
    [8, 2], // 4+4
    [12, 4], // 3+3+3+3
  ])("%i duplas: no máximo %i cabeças (uma por grupo)", (duplas, maximo) => {
    const cabecas = Object.fromEntries(
      Array.from({ length: maximo + 1 }, (_, i) => [i, i + 1])
    );
    expect(() => ordenarCabecasDeChave(formacoes(duplas, cabecas))).toThrow(
      new BadRequestError(`Máximo de ${maximo} cabeça(s) de chave: uma por grupo`)
    );
    delete cabecas[maximo];
    expect(ordenarCabecasDeChave(formacoes(duplas, cabecas))).toHaveLength(maximo);
  });

  it("grupo único não tem cabeça de chave", () => {
    expect(() => ordenarCabecasDeChave(formacoes(9, { 0: 1 }), true)).toThrow(
      /grupo único não tem cabeça de chave/
    );
  });

  it.each([
    ["ordem repetida", { 0: 1, 1: 1 }],
    ["ordem zero", { 0: 0 }],
    ["ordem quebrada", { 0: 1.5 }],
  ])("recusa %s", (_, cabecas) => {
    expect(() => ordenarCabecasDeChave(formacoes(9, cabecas))).toThrow(
      "Ordem das cabeças de chave inválida"
    );
  });
});
