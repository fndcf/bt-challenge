/**
 * Testes das seções da página DetalhesEtapa
 */

import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import { ActionsSection } from "@/pages/DetalhesEtapa/components/ActionsSection";
import { DuplasManuaisTab } from "@/pages/DetalhesEtapa/components/DuplasManuaisTab";
import { EtapaInfoCards } from "@/pages/DetalhesEtapa/components/EtapaInfoCards";
import { InscricoesTab } from "@/pages/DetalhesEtapa/components/InscricoesTab";
import { FormatoEtapa, StatusEtapa } from "@/types/etapa";
import {
  distribuirEmGrupos,
  getFormatoEtapaLabel,
  getQtdGrupos,
} from "@/utils/etapa";
import { usarDialogosDeTeste } from "../mocks/dialogos";

usarDialogosDeTeste();

const etapa = (extra: object = {}): any => ({
  id: "etapa-1",
  arenaId: "arena-1",
  nome: "Etapa 1",
  formato: FormatoEtapa.DUPLA_FIXA,
  status: StatusEtapa.INSCRICOES_ABERTAS,
  genero: "masculino",
  maxJogadores: 16,
  totalInscritos: 16,
  qtdGrupos: 2,
  jogadoresPorGrupo: 4,
  chavesGeradas: false,
  dataInicio: "2026-01-10T12:00:00",
  dataFim: "2026-01-20T12:00:00",
  dataRealizacao: "2026-01-25T12:00:00",
  ...extra,
});

const inscricao = (n: number, genero = "masculino"): any => ({
  id: `insc-${n}`,
  jogadorId: `jog-${n}`,
  jogadorNome: `Jogador ${n}`,
  jogadorNivel: "iniciante",
  jogadorGenero: genero,
  status: "confirmada",
});

describe("utils/etapa", () => {
  it("monta o nome do formato com a variante", () => {
    expect(getFormatoEtapaLabel(etapa())).toBe("Dupla Fixa");
    expect(
      getFormatoEtapaLabel(
        etapa({ formato: FormatoEtapa.SUPER_X, varianteSuperX: 12 })
      )
    ).toBe("Super 12");
    expect(
      getFormatoEtapaLabel(
        etapa({ formato: FormatoEtapa.TEAMS, varianteTeams: 6 })
      )
    ).toBe("Teams 6");
  });

  it.each([
    [5, [5]],
    [6, [3, 3]],
    [8, [4, 4]],
    [11, [3, 4, 4]],
    [12, [3, 3, 3, 3]],
    [16, [3, 3, 3, 3, 4]],
    [26, [3, 3, 3, 3, 3, 3, 4, 4]],
  ])("%i equipes no Teams viram os grupos %j", (equipes, grupos) => {
    expect(distribuirEmGrupos(equipes)).toEqual(grupos);
  });
});

describe("getQtdGrupos", () => {
  // Casos reais do emulador, onde o qtdGrupos gravado vinha errado
  it.each([
    ["Rei da Praia 16", { formato: FormatoEtapa.REI_DA_PRAIA, totalInscritos: 16, qtdGrupos: 2 }, 4],
    ["Rei da Praia 12", { formato: FormatoEtapa.REI_DA_PRAIA, totalInscritos: 12, qtdGrupos: 2 }, 3],
    ["Teams 4 com 16", { formato: FormatoEtapa.TEAMS, varianteTeams: 4, totalInscritos: 16, qtdGrupos: 2 }, 1],
    ["Teams 4 com 24", { formato: FormatoEtapa.TEAMS, varianteTeams: 4, totalInscritos: 24, qtdGrupos: 3 }, 2],
    ["Teams 4 com 48", { formato: FormatoEtapa.TEAMS, varianteTeams: 4, totalInscritos: 48, qtdGrupos: 6 }, 4],
    ["Dupla Fixa 16", { totalInscritos: 16, qtdGrupos: 2 }, 2],
    ["Dupla Fixa 52", { totalInscritos: 52, qtdGrupos: 7 }, 8],
    ["Dupla Fixa grupo único", { totalInscritos: 16, grupoUnico: true }, 1],
    ["Super X", { formato: FormatoEtapa.SUPER_X, totalInscritos: 8 }, 1],
  ])("%s", (_, dados, esperado) => {
    expect(getQtdGrupos(etapa({ ...dados, chavesGeradas: true }))).toBe(esperado);
  });

  it("antes de gerar usa as vagas da etapa", () => {
    expect(
      getQtdGrupos(
        etapa({ formato: FormatoEtapa.REI_DA_PRAIA, totalInscritos: 3, maxJogadores: 12 })
      )
    ).toBe(3);
  });
});

describe("ActionsSection", () => {
  const acoes = {
    isReiDaPraia: false,
    onAbrirInscricoes: jest.fn(),
    onEncerrarInscricoes: jest.fn(),
    onGerarChaves: jest.fn(),
    onApagarChaves: jest.fn(),
    onVerChaves: jest.fn(),
    onSubstituirJogador: jest.fn(),
    onExportarSumula: jest.fn(),
  };

  it("só deixa gerar com as vagas completas", () => {
    render(
      <ActionsSection
        {...acoes}
        etapa={etapa({
          status: StatusEtapa.INSCRICOES_ENCERRADAS,
          totalInscritos: 15,
        })}
      />
    );

    expect(screen.getByText("Gerar Chaves")).toBeDisabled();
    expect(screen.getByText("Faltam 1 jogador (15/16)")).toBeInTheDocument();
    expect(screen.getByText("Reabrir Inscrições")).toBeInTheDocument();
  });

  it("depois de gerar mostra ver, substituir, súmula e apagar", () => {
    render(
      <ActionsSection
        {...acoes}
        isTeams
        etapa={etapa({
          formato: FormatoEtapa.TEAMS,
          status: StatusEtapa.CHAVES_GERADAS,
          chavesGeradas: true,
        })}
      />
    );

    fireEvent.click(screen.getByText("Ver Equipes"));
    fireEvent.click(screen.getByText("Substituir Jogador"));
    fireEvent.click(screen.getByText("Exportar Súmula"));
    fireEvent.click(screen.getByText("Apagar Equipes"));

    expect(acoes.onVerChaves).toHaveBeenCalled();
    expect(acoes.onSubstituirJogador).toHaveBeenCalled();
    expect(acoes.onExportarSumula).toHaveBeenCalled();
    expect(acoes.onApagarChaves).toHaveBeenCalled();
  });

  it("não deixa encerrar o Rei da Praia fora do múltiplo de 4", () => {
    render(
      <ActionsSection
        {...acoes}
        isReiDaPraia
        etapa={etapa({ formato: FormatoEtapa.REI_DA_PRAIA, totalInscritos: 10 })}
      />
    );

    expect(screen.getByText("Encerrar Inscrições")).toBeDisabled();
    expect(
      screen.getByText(
        "Rei da Praia precisa de um número de jogadores múltiplo de 4. Inscritos: 10. Válidos: 8 ou 12."
      )
    ).toBeInTheDocument();
  });

  it("encerra com vagas sobrando avisando que a etapa diminui", () => {
    render(
      <ActionsSection
        {...acoes}
        etapa={etapa({ totalInscritos: 12, maxJogadores: 16 })}
      />
    );

    fireEvent.click(screen.getByText("Encerrar Inscrições"));

    expect(acoes.onEncerrarInscricoes).toHaveBeenCalled();
    expect(
      screen.getByText(
        "A etapa está configurada para 16 jogadores e tem 12 inscritos. Se encerrar agora, ela passa a ter 12 jogadores."
      )
    ).toBeInTheDocument();
  });

  it("etapa mista com homens e mulheres desiguais não encerra", () => {
    render(
      <ActionsSection
        {...acoes}
        etapa={etapa({ genero: "misto", totalInscritos: 8 })}
        inscricoes={[1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
          inscricao(n, n <= 5 ? "masculino" : "feminino")
        )}
      />
    );

    expect(screen.getByText("Encerrar Inscrições")).toBeDisabled();
    expect(
      screen.getByText(/mesmo número de homens e mulheres/)
    ).toBeInTheDocument();
  });
});

describe("EtapaInfoCards", () => {
  it("mostra progresso e estrutura do Teams", () => {
    render(
      <EtapaInfoCards
        etapa={etapa({
          formato: FormatoEtapa.TEAMS,
          varianteTeams: 4,
          totalInscritos: 24,
          maxJogadores: 32,
          genero: "misto",
        })}
        progresso={75}
        isReiDaPraia={false}
        isTeams
      />
    );

    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "75"
    );
    expect(screen.getByText("2 grupos + eliminatórias")).toBeInTheDocument();
    expect(screen.getByText("Equipes não geradas")).toBeInTheDocument();
    expect(screen.getByText("Misto")).toBeInTheDocument();
  });
});

describe("InscricoesTab", () => {
  const props = {
    onInscricao: jest.fn(),
    onCancelar: jest.fn(),
    onCancelarMultiplos: jest.fn().mockResolvedValue(undefined),
  };

  it("seleciona, cancela em lote e cancela um", async () => {
    jest.spyOn(window, "confirm").mockReturnValue(true);
    render(
      <InscricoesTab
        {...props}
        etapa={etapa({ totalInscritos: 2 })}
        inscricoes={[inscricao(1), inscricao(2)]}
      />
    );

    fireEvent.click(screen.getByLabelText("Cancelar inscrição de Jogador 2"));
    expect(props.onCancelar).toHaveBeenCalledWith("insc-2", "Jogador 2");

    fireEvent.click(screen.getByRole("checkbox", { name: /Jogador 1/ }));
    expect(screen.getByText("1 selecionado(s)")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Excluir Selecionados"));

    await waitFor(() =>
      expect(props.onCancelarMultiplos).toHaveBeenCalledWith(["insc-1"])
    );
    await waitFor(() =>
      expect(screen.queryByText("1 selecionado(s)")).not.toBeInTheDocument()
    );
  });

  it("com chaves geradas só mostra a lista", () => {
    render(
      <InscricoesTab
        {...props}
        etapa={etapa({ status: StatusEtapa.CHAVES_GERADAS, chavesGeradas: true })}
        inscricoes={[inscricao(1)]}
      />
    );

    expect(screen.getByText("Jogador 1")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.queryByText("Inscrever Jogador")).not.toBeInTheDocument();
    expect(screen.queryByText(/reabra as inscrições/)).not.toBeInTheDocument();
  });

  it("com inscrições encerradas não remove: pede para reabrir", () => {
    render(
      <InscricoesTab
        {...props}
        etapa={etapa({ status: StatusEtapa.INSCRICOES_ENCERRADAS })}
        inscricoes={[inscricao(1), inscricao(2)]}
      />
    );

    expect(screen.getByText("Jogador 1")).toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Cancelar inscrição de Jogador 1")
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Excluir Selecionados")).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Inscrições encerradas. Para remover jogadores, reabra as inscrições."
      )
    ).toBeInTheDocument();
  });

  it("mostra o gênero só em etapa mista", () => {
    const { rerender } = render(
      <InscricoesTab {...props} etapa={etapa()} inscricoes={[inscricao(1)]} />
    );
    expect(screen.queryByText(/Masculino/)).not.toBeInTheDocument();

    rerender(
      <InscricoesTab
        {...props}
        etapa={etapa({ genero: "misto" })}
        inscricoes={[inscricao(1)]}
      />
    );
    expect(screen.getByText(/Masculino|^M$|♂/)).toBeInTheDocument();
  });
});

describe("DuplasManuaisTab", () => {
  const escolher = (nome: string) =>
    // (?!\d): "Jogador 1" não pode pegar "Jogador 10"
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${nome}(?!\\d)`) }));

  it("monta as duplas na ordem dos cliques e confirma", async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    render(
      <DuplasManuaisTab
        inscricoes={[1, 2, 3, 4].map((n) => inscricao(n))}
        onConfirm={onConfirm}
      />
    );

    const confirmar = screen.getByText("Confirmar Duplas e Gerar Chaves");
    expect(confirmar).toBeDisabled();

    ["Jogador 1", "Jogador 3", "Jogador 2", "Jogador 4"].forEach(escolher);
    expect(
      screen.getByText("Todos os jogadores foram alocados")
    ).toBeInTheDocument();
    fireEvent.click(confirmar);

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledWith([
        { jogador1Id: "jog-1", jogador2Id: "jog-3" },
        { jogador1Id: "jog-2", jogador2Id: "jog-4" },
      ])
    );
  });

  describe("cabeças de chave", () => {
    // 12 inscritos = 6 duplas = 2 grupos: até 2 cabeças
    const montarSeisDuplas = () =>
      Array.from({ length: 12 }, (_, i) => `Jogador ${i + 1}`).forEach(escolher);
    const marcar = () =>
      screen.getAllByRole("button", { name: "Marcar como cabeça de chave" });

    it("marca uma por grupo e envia a ordem em que foram marcadas", async () => {
      const onConfirm = jest.fn().mockResolvedValue(undefined);
      render(
        <DuplasManuaisTab
          inscricoes={Array.from({ length: 12 }, (_, i) => inscricao(i + 1))}
          onConfirm={onConfirm}
        />
      );
      montarSeisDuplas();

      fireEvent.click(marcar()[1]); // Dupla 2 → Cabeça 1
      fireEvent.click(marcar()[0]); // Dupla 1 → Cabeça 2
      expect(screen.getByText("Cabeça 1")).toBeInTheDocument();
      expect(screen.getByText("Cabeça 2")).toBeInTheDocument();
      // Limite de 2 (2 grupos): as outras não podem mais ser marcadas
      marcar().forEach((botao) => expect(botao).toBeDisabled());

      fireEvent.click(screen.getByText("Confirmar Duplas e Gerar Chaves"));
      await waitFor(() => expect(onConfirm).toHaveBeenCalled());
      const formacoes = onConfirm.mock.calls[0][0];
      expect(formacoes[1]).toEqual({ jogador1Id: "jog-3", jogador2Id: "jog-4", cabecaDeChave: 1 });
      expect(formacoes[0]).toEqual({ jogador1Id: "jog-1", jogador2Id: "jog-2", cabecaDeChave: 2 });
      expect(formacoes[2]).toEqual({ jogador1Id: "jog-5", jogador2Id: "jog-6" });
    });

    it("dupla que perde um jogador deixa de ser cabeça", () => {
      render(
        <DuplasManuaisTab
          inscricoes={Array.from({ length: 12 }, (_, i) => inscricao(i + 1))}
          onConfirm={jest.fn()}
        />
      );
      montarSeisDuplas();
      fireEvent.click(marcar()[0]);
      expect(screen.getByText("Cabeça 1")).toBeInTheDocument();

      fireEvent.click(screen.getByLabelText("Remover Jogador 1"));

      expect(screen.queryByText("Cabeça 1")).not.toBeInTheDocument();
    });

    it("grupo único não tem cabeça de chave", () => {
      render(
        <DuplasManuaisTab
          inscricoes={Array.from({ length: 12 }, (_, i) => inscricao(i + 1))}
          grupoUnico
          onConfirm={jest.fn()}
        />
      );
      montarSeisDuplas();

      expect(screen.queryByRole("button", { name: /cabeça de chave/ })).not.toBeInTheDocument();
    });
  });

  it("com inscrições abertas não deixa montar nem confirmar", () => {
    render(
      <DuplasManuaisTab
        inscricoes={[1, 2, 3, 4].map((n) => inscricao(n))}
        inscricoesAbertas
        onConfirm={jest.fn()}
      />
    );

    expect(screen.getByText(/Encerre as inscrições para montar as duplas/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Jogador 1/ })).toBeDisabled();
    expect(screen.getByText("Confirmar Duplas e Gerar Chaves").closest("button")).toBeDisabled();
  });

  it("remover devolve o jogador à lista e libera a vaga", () => {
    render(
      <DuplasManuaisTab
        inscricoes={[inscricao(1), inscricao(2)]}
        onConfirm={jest.fn()}
      />
    );

    escolher("Jogador 1");
    expect(screen.getByText("Jogadores Disponíveis (1)")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Remover Jogador 1"));
    expect(screen.getByText("Jogadores Disponíveis (2)")).toBeInTheDocument();
    expect(screen.getByText("0/2")).toBeInTheDocument();
  });

  it("no misto recusa dupla do mesmo gênero", () => {
    const onConfirm = jest.fn();
    render(
      <DuplasManuaisTab
        isMisto
        inscricoes={[
          inscricao(1),
          inscricao(2),
          inscricao(3, "feminino"),
          inscricao(4, "feminino"),
        ]}
        onConfirm={onConfirm}
      />
    );

    [1, 2, 3, 4].forEach((n) => escolher(`Jogador ${n}`));
    fireEvent.click(screen.getByText("Confirmar Duplas e Gerar Chaves"));

    expect(
      within(screen.getByRole("alert")).getByText(/Dupla 1: etapa mista/)
    ).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
