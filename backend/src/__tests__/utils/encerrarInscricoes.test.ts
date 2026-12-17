/**
 * Quantos inscritos cada formato precisa para fechar as inscrições
 */

import { FormatoEtapa } from "../../models/Etapa";
import { validarInscritosParaEncerrar } from "../../utils/encerrarInscricoes";

const validar = (
  formato: FormatoEtapa,
  totalInscritos: number,
  extra: Record<string, number> = {}
) => validarInscritosParaEncerrar({ formato, totalInscritos, ...extra });

describe("validarInscritosParaEncerrar", () => {
  describe("Dupla Fixa", () => {
    it.each([4, 6, 12])("%i jogadores: pode encerrar", (total) => {
      expect(validar(FormatoEtapa.DUPLA_FIXA, total)).toBeNull();
    });

    it("menos de 4 não fecha", () => {
      expect(validar(FormatoEtapa.DUPLA_FIXA, 2)).toMatch(/no mínimo 4/);
    });

    it("número ímpar não fecha", () => {
      expect(validar(FormatoEtapa.DUPLA_FIXA, 11)).toMatch(/número par/);
    });

    it("etapa antiga sem formato segue a Dupla Fixa", () => {
      expect(validarInscritosParaEncerrar({ totalInscritos: 7 })).toMatch(
        /número par/
      );
    });
  });

  describe("Rei da Praia", () => {
    it.each([8, 12, 20])("%i jogadores: pode encerrar", (total) => {
      expect(validar(FormatoEtapa.REI_DA_PRAIA, total)).toBeNull();
    });

    it("menos de 8 não fecha", () => {
      expect(validar(FormatoEtapa.REI_DA_PRAIA, 4)).toMatch(/no mínimo 8/);
    });

    it("fora do múltiplo de 4 mostra os valores válidos", () => {
      expect(validar(FormatoEtapa.REI_DA_PRAIA, 10)).toBe(
        "Rei da Praia precisa de um número de jogadores múltiplo de 4. Inscritos: 10. Válidos: 8 ou 12."
      );
    });
  });

  describe("Super X", () => {
    it("precisa de exatamente a variante", () => {
      expect(validar(FormatoEtapa.SUPER_X, 12, { varianteSuperX: 12 })).toBeNull();
      expect(validar(FormatoEtapa.SUPER_X, 8, { varianteSuperX: 12 })).toBe(
        "Super 12 precisa de exatamente 12 jogadores inscritos. Inscritos: 8."
      );
    });
  });

  describe("Teams", () => {
    it.each([
      [4, 8],
      [4, 12],
      [6, 12],
    ])("Teams %i com %i jogadores: pode encerrar", (variante, total) => {
      expect(
        validar(FormatoEtapa.TEAMS, total, { varianteTeams: variante })
      ).toBeNull();
    });

    it("precisa de 2 equipes", () => {
      expect(validar(FormatoEtapa.TEAMS, 6, { varianteTeams: 6 })).toMatch(
        /no mínimo 12 jogadores inscritos \(2 equipes\)/
      );
    });

    it("fora do múltiplo mostra os valores válidos", () => {
      expect(validar(FormatoEtapa.TEAMS, 14, { varianteTeams: 4 })).toMatch(
        /múltiplo de 4\. Inscritos: 14\. Válidos: 12 ou 16\./
      );
    });
  });

  describe("etapa mista", () => {
    it("com o mesmo número de cada gênero, pode encerrar", () => {
      expect(
        validar(FormatoEtapa.DUPLA_FIXA, 8, { masculinos: 4, femininos: 4 })
      ).toBeNull();
    });

    it("gêneros desiguais não fecham", () => {
      expect(
        validar(FormatoEtapa.DUPLA_FIXA, 8, { masculinos: 5, femininos: 3 })
      ).toBe(
        "Etapa mista precisa do mesmo número de homens e mulheres. Inscritos: 5 masculino(s) e 3 feminina(s)."
      );
    });
  });
});
