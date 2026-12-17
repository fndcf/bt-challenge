/**
 * Quantos inscritos cada formato precisa para fechar as inscrições
 * (cópia da regra do backend)
 */

import { FormatoEtapa } from "@/types/etapa";
import { GeneroJogador } from "@/types/jogador";
import {
  motivoParaNaoEncerrar,
  validarInscritosParaEncerrar,
} from "@/utils/encerrarInscricoes";

const validar = (
  formato: FormatoEtapa,
  totalInscritos: number,
  extra: Record<string, number> = {}
) => validarInscritosParaEncerrar({ formato, totalInscritos, ...extra });

describe("validarInscritosParaEncerrar", () => {
  it.each([
    [FormatoEtapa.DUPLA_FIXA, 4],
    [FormatoEtapa.DUPLA_FIXA, 12],
    [FormatoEtapa.REI_DA_PRAIA, 8],
    [FormatoEtapa.REI_DA_PRAIA, 20],
  ])("%s com %i jogadores: pode encerrar", (formato, total) => {
    expect(validar(formato, total)).toBeNull();
  });

  it("Dupla Fixa precisa de no mínimo 4 e número par", () => {
    expect(validar(FormatoEtapa.DUPLA_FIXA, 2)).toMatch(/no mínimo 4/);
    expect(validar(FormatoEtapa.DUPLA_FIXA, 11)).toMatch(/número par/);
  });

  it("Rei da Praia precisa de 8 ou mais, múltiplo de 4", () => {
    expect(validar(FormatoEtapa.REI_DA_PRAIA, 4)).toMatch(/no mínimo 8/);
    expect(validar(FormatoEtapa.REI_DA_PRAIA, 10)).toBe(
      "Rei da Praia precisa de um número de jogadores múltiplo de 4. Inscritos: 10. Válidos: 8 ou 12."
    );
  });

  it("Super X precisa de exatamente a variante", () => {
    expect(validar(FormatoEtapa.SUPER_X, 8, { varianteSuperX: 8 })).toBeNull();
    expect(validar(FormatoEtapa.SUPER_X, 7, { varianteSuperX: 8 })).toBe(
      "Super 8 precisa de exatamente 8 jogadores inscritos. Inscritos: 7."
    );
  });

  it("Teams precisa de 2 equipes e múltiplo da variante", () => {
    expect(validar(FormatoEtapa.TEAMS, 12, { varianteTeams: 6 })).toBeNull();
    expect(validar(FormatoEtapa.TEAMS, 6, { varianteTeams: 6 })).toMatch(
      /no mínimo 12 jogadores inscritos \(2 equipes\)/
    );
    expect(validar(FormatoEtapa.TEAMS, 14, { varianteTeams: 4 })).toMatch(
      /Válidos: 12 ou 16\./
    );
  });
});

describe("motivoParaNaoEncerrar", () => {
  const inscricoes = (masculinos: number, femininos: number) => [
    ...Array(masculinos).fill({ jogadorGenero: "masculino", status: "confirmada" }),
    ...Array(femininos).fill({ jogadorGenero: "feminino", status: "confirmada" }),
  ];

  const dfMista = {
    formato: FormatoEtapa.DUPLA_FIXA,
    genero: GeneroJogador.MISTO,
    totalInscritos: 8,
  };

  it("Dupla Fixa mista confere homens e mulheres", () => {
    expect(motivoParaNaoEncerrar(dfMista, inscricoes(4, 4))).toBeNull();
    expect(motivoParaNaoEncerrar(dfMista, inscricoes(5, 3))).toMatch(
      /5 masculino\(s\) e 3 feminina\(s\)/
    );
  });

  it("sem a lista de inscrições, a conta de gênero fica para o backend", () => {
    expect(motivoParaNaoEncerrar(dfMista)).toBeNull();
  });

  it("inscrição cancelada não conta", () => {
    expect(
      motivoParaNaoEncerrar(dfMista, [
        ...inscricoes(4, 4),
        { jogadorGenero: "masculino", status: "cancelada" },
      ])
    ).toBeNull();
  });

  it("Rei da Praia misto não divide por gênero", () => {
    expect(
      motivoParaNaoEncerrar(
        { ...dfMista, formato: FormatoEtapa.REI_DA_PRAIA },
        inscricoes(5, 3)
      )
    ).toBeNull();
  });
});
