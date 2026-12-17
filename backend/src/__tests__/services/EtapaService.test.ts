/**
 * Testes do EtapaService
 */

jest.mock("../../utils/logger", () => ({
  __esModule: true,
  default: {
    info: jest.fn(),
    error: jest.fn(),
    warn: jest.fn(),
    debug: jest.fn(),
    critical: jest.fn(),
  },
}));

const mockUpdate = jest.fn().mockResolvedValue(undefined);
const mockDoc = jest.fn(() => ({ update: mockUpdate }));
const mockCollection = jest.fn(() => ({ doc: mockDoc }));

jest.mock("../../config/firebase", () => ({
  db: { collection: mockCollection },
  auth: { verifyIdToken: jest.fn() },
}));

// Mock de todos os repositories
jest.mock("../../repositories/firebase/EtapaRepository", () => ({
  EtapaRepository: jest.fn(),
}));
jest.mock("../../repositories/firebase/InscricaoRepository", () => ({
  InscricaoRepository: jest.fn(),
}));
jest.mock("../../repositories/firebase/JogadorRepository", () => ({
  JogadorRepository: jest.fn(),
}));
jest.mock("../../repositories/firebase/ConfigRepository", () => ({
  ConfigRepository: jest.fn(),
}));
// Mock do CabecaDeChaveService
const mockCabecaDeChaveService = {
  deletarPorEtapa: jest.fn().mockResolvedValue(0),
  removerSeExistirem: jest.fn(),
};
jest.mock("../../services/CabecaDeChaveService", () => ({
  __esModule: true,
  default: mockCabecaDeChaveService,
}));
jest.mock("../../repositories/firebase/EstatisticasJogadorRepository", () => ({
  EstatisticasJogadorRepository: jest.fn(),
}));
jest.mock("../../repositories/firebase/GrupoRepository", () => ({
  GrupoRepository: jest.fn(),
}));
jest.mock("../../repositories/firebase/DuplaRepository", () => ({
  DuplaRepository: jest.fn(),
}));
jest.mock("../../repositories/firebase/ConfrontoEliminatorioRepository", () => ({
  ConfrontoEliminatorioRepository: jest.fn(),
}));

import { EtapaService } from "../../services/EtapaService";
import { BadRequestError } from "../../utils/errors";
import {
  createMockEtapaRepository,
  createMockInscricaoRepository,
  createMockJogadorRepository,
} from "../mocks/repositories";
import {
  createEtapaFixture,
  createCriarEtapaDTO,
  createJogadorFixture,
  createInscricaoFixture,
  TEST_IDS,
  NivelJogador,
  GeneroJogador,
  StatusEtapa,
} from "../fixtures";
import {
  FormatoEtapa,
  TipoFormacaoEquipe,
  VarianteSuperX,
  VarianteTeams,
} from "../../models/Etapa";

describe("EtapaService", () => {
  let mockEtapaRepository: ReturnType<typeof createMockEtapaRepository>;
  let mockInscricaoRepository: ReturnType<typeof createMockInscricaoRepository>;
  let mockJogadorRepository: ReturnType<typeof createMockJogadorRepository>;
  let etapaService: EtapaService;

  const TEST_ARENA_ID = TEST_IDS.arena;
  const TEST_ADMIN_ID = TEST_IDS.admin;
  const TEST_ETAPA_ID = TEST_IDS.etapa;

  beforeEach(() => {
    jest.clearAllMocks();

    mockEtapaRepository = createMockEtapaRepository();
    mockInscricaoRepository = createMockInscricaoRepository();
    mockJogadorRepository = createMockJogadorRepository();

    etapaService = new EtapaService(
      mockEtapaRepository,
      mockInscricaoRepository,
      mockJogadorRepository
    );
  });

  describe("criar", () => {
    it("deve criar uma etapa com dados válidos", async () => {
      const dadosCriacao = createCriarEtapaDTO();
      const etapaCriada = createEtapaFixture({ id: TEST_ETAPA_ID });

      mockEtapaRepository.criar.mockResolvedValue(etapaCriada);

      const result = await etapaService.criar(
        TEST_ARENA_ID,
        TEST_ADMIN_ID,
        dadosCriacao
      );

      expect(mockEtapaRepository.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          arenaId: TEST_ARENA_ID,
          criadoPor: TEST_ADMIN_ID,
          nome: dadosCriacao.nome,
          nivel: dadosCriacao.nivel,
          genero: dadosCriacao.genero,
          formato: dadosCriacao.formato,
        })
      );
      expect(result.id).toBe(TEST_ETAPA_ID);
    });

    it("deve lançar erro se data fim for anterior à data início", async () => {
      const dataInicio = new Date();
      dataInicio.setDate(dataInicio.getDate() + 14);

      const dataFim = new Date();
      dataFim.setDate(dataFim.getDate() + 7);

      const dadosInvalidos = createCriarEtapaDTO({
        dataInicio: dataInicio.toISOString(),
        dataFim: dataFim.toISOString(),
      });

      await expect(
        etapaService.criar(TEST_ARENA_ID, TEST_ADMIN_ID, dadosInvalidos)
      ).rejects.toThrow("Data fim deve ser posterior à data início");
    });

    it("deve lançar erro se maxJogadores for ímpar", async () => {
      const dadosInvalidos = createCriarEtapaDTO({
        maxJogadores: 15,
      });

      await expect(
        etapaService.criar(TEST_ARENA_ID, TEST_ADMIN_ID, dadosInvalidos)
      ).rejects.toThrow("Número de jogadores deve ser par");
    });
  });

  describe("buscarPorId", () => {
    it("deve retornar etapa quando encontrada", async () => {
      const etapa = createEtapaFixture({ id: TEST_ETAPA_ID });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      const result = await etapaService.buscarPorId(TEST_ETAPA_ID, TEST_ARENA_ID);

      expect(mockEtapaRepository.buscarPorIdEArena).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        TEST_ARENA_ID
      );
      expect(result).toEqual(etapa);
    });

    it("deve retornar null quando etapa não encontrada", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(null);

      const result = await etapaService.buscarPorId(
        "id-inexistente",
        TEST_ARENA_ID
      );

      expect(result).toBeNull();
    });
  });

  describe("inscreverJogador", () => {
    it("deve inscrever jogador com sucesso", async () => {
      const etapa = createEtapaFixture({
        id: TEST_ETAPA_ID,
        status: StatusEtapa.INSCRICOES_ABERTAS,
        totalInscritos: 0,
        maxJogadores: 16,
      });
      const jogador = createJogadorFixture({
        id: TEST_IDS.jogador1,
        nivel: NivelJogador.INTERMEDIARIO,
        genero: GeneroJogador.MASCULINO,
      });
      const inscricao = createInscricaoFixture();

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);
      mockInscricaoRepository.jogadorInscrito.mockResolvedValue(false);
      mockInscricaoRepository.criar.mockResolvedValue(inscricao);
      mockEtapaRepository.incrementarInscritos.mockResolvedValue(undefined);

      const result = await etapaService.inscreverJogador(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        { jogadorId: TEST_IDS.jogador1 }
      );

      expect(mockInscricaoRepository.criar).toHaveBeenCalled();
      expect(mockEtapaRepository.incrementarInscritos).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        TEST_IDS.jogador1
      );
      expect(result.id).toBe(inscricao.id);
    });

    it("deve lançar erro se etapa não encontrada", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(null);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: TEST_IDS.jogador1,
        })
      ).rejects.toThrow("Etapa não encontrada");
    });

    it("deve lançar erro se inscrições não estão abertas", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ENCERRADAS,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: TEST_IDS.jogador1,
        })
      ).rejects.toThrow("Inscrições não estão abertas para esta etapa");
    });

    it("deve lançar erro se etapa está lotada", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        totalInscritos: 16,
        maxJogadores: 16,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: TEST_IDS.jogador1,
        })
      ).rejects.toThrow("Etapa atingiu o número máximo de jogadores");
    });

    it("deve lançar erro se jogador não encontrado", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(null);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: "jogador-inexistente",
        })
      ).rejects.toThrow("Jogador não encontrado");
    });

    it("deve lançar erro se nível do jogador não corresponde", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        nivel: NivelJogador.AVANCADO,
      });
      const jogador = createJogadorFixture({
        nivel: NivelJogador.INICIANTE,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: TEST_IDS.jogador1,
        })
      ).rejects.toThrow("Este jogador não pode se inscrever nesta etapa");
    });

    it("deve lançar erro se jogador já está inscrito", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
      });
      const jogador = createJogadorFixture();

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);
      mockInscricaoRepository.jogadorInscrito.mockResolvedValue(true);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: TEST_IDS.jogador1,
        })
      ).rejects.toThrow("Jogador já está inscrito nesta etapa");
    });
  });

  describe("listar", () => {
    it("deve listar etapas com filtros", async () => {
      const etapas = [createEtapaFixture()];
      const expectedResponse = {
        etapas,
        total: 1,
        limite: 10,
        offset: 0,
        temMais: false,
      };

      mockEtapaRepository.listar.mockResolvedValue(expectedResponse);

      const result = await etapaService.listar({
        arenaId: TEST_ARENA_ID,
        status: StatusEtapa.INSCRICOES_ABERTAS,
      });

      expect(mockEtapaRepository.listar).toHaveBeenCalledWith({
        arenaId: TEST_ARENA_ID,
        status: StatusEtapa.INSCRICOES_ABERTAS,
      });
      expect(result.etapas).toHaveLength(1);
    });
  });

  describe("atualizar", () => {
    it("deve atualizar etapa existente", async () => {
      const etapaOriginal = createEtapaFixture({
        chavesGeradas: false,
        totalInscritos: 0,
      });
      const etapaAtualizada = createEtapaFixture({
        nome: "Etapa Atualizada",
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapaOriginal);
      mockEtapaRepository.atualizar.mockResolvedValue(etapaAtualizada);

      const result = await etapaService.atualizar(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        { nome: "Etapa Atualizada" }
      );

      expect(mockEtapaRepository.atualizar).toHaveBeenCalled();
      expect(result.nome).toBe("Etapa Atualizada");
    });

    it("Super X: trocar a variante leva junto o número de jogadores", async () => {
      const etapa = createEtapaFixture({
        formato: FormatoEtapa.SUPER_X,
        varianteSuperX: VarianteSuperX.SUPER_8,
        maxJogadores: 8,
        chavesGeradas: false,
        totalInscritos: 6,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockEtapaRepository.atualizar.mockResolvedValue(etapa);

      await etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
        varianteSuperX: VarianteSuperX.SUPER_12,
      });

      expect(mockEtapaRepository.atualizar).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        expect.objectContaining({ varianteSuperX: 12, maxJogadores: 12 })
      );
    });

    it("Super X: não volta para Super 8 com mais de 8 inscritos", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(
        createEtapaFixture({
          formato: FormatoEtapa.SUPER_X,
          varianteSuperX: VarianteSuperX.SUPER_12,
          maxJogadores: 12,
          chavesGeradas: false,
          totalInscritos: 10,
        })
      );

      await expect(
        etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
          varianteSuperX: VarianteSuperX.SUPER_8,
        })
      ).rejects.toThrow("Não é possível reduzir para 8 jogadores");
      expect(mockEtapaRepository.atualizar).not.toHaveBeenCalled();
    });

    it("Teams: recusa número de jogadores fora do múltiplo da nova variante", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(
        createEtapaFixture({
          formato: FormatoEtapa.TEAMS,
          varianteTeams: VarianteTeams.TEAMS_4,
          tipoFormacaoEquipe: TipoFormacaoEquipe.BALANCEADO,
          maxJogadores: 16,
          chavesGeradas: false,
          totalInscritos: 0,
        })
      );

      await expect(
        etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
          varianteTeams: VarianteTeams.TEAMS_6,
        })
      ).rejects.toThrow("Teams 6: número de jogadores deve ser múltiplo de 6");
    });

    it("deve lançar erro ao atualizar etapa inexistente", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(null);

      await expect(
        etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
          nome: "Novo Nome",
        })
      ).rejects.toThrow("Etapa não encontrada");
    });

    it.each([
      [FormatoEtapa.TEAMS, 4, 104, true],
      [FormatoEtapa.TEAMS, 4, 108, false],
      [FormatoEtapa.TEAMS, 6, 156, true],
      [FormatoEtapa.REI_DA_PRAIA, undefined, 68, false],
    ])("%s (%s) com %i jogadores: aceita = %s", async (formato, varianteTeams, maxJogadores, aceita) => {
      const etapa = createEtapaFixture({
        formato,
        varianteTeams: varianteTeams as any,
        chavesGeradas: false,
        totalInscritos: 0,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockEtapaRepository.atualizar.mockResolvedValue(etapa);

      const atualizar = etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
        maxJogadores,
      });

      if (aceita) await expect(atualizar).resolves.toBeDefined();
      else await expect(atualizar).rejects.toThrow(/Máximo de \d+ jogadores/);
    });

    it("deve lançar erro se chaves já foram geradas", async () => {
      const etapa = createEtapaFixture({ chavesGeradas: true });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
          nome: "Novo Nome",
        })
      ).rejects.toThrow("Não é possível editar etapa após geração de chaves");
    });

    it("deve lançar erro ao alterar nível com inscritos", async () => {
      const etapa = createEtapaFixture({
        chavesGeradas: false,
        totalInscritos: 5,
        nivel: NivelJogador.INTERMEDIARIO,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
          nivel: NivelJogador.AVANCADO,
        })
      ).rejects.toThrow(
        "Não é possível alterar o nível da etapa após ter inscritos"
      );
    });
  });

  describe("deletar", () => {
    it("deve deletar etapa sem inscritos", async () => {
      const etapa = createEtapaFixture({
        totalInscritos: 0,
        chavesGeradas: false,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockCabecaDeChaveService.deletarPorEtapa.mockResolvedValue(0);
      mockEtapaRepository.deletar.mockResolvedValue(undefined);

      await etapaService.deletar(TEST_ETAPA_ID, TEST_ARENA_ID);

      expect(mockEtapaRepository.deletar).toHaveBeenCalledWith(TEST_ETAPA_ID);
    });

    it("deve lançar erro ao deletar etapa inexistente", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(null);

      await expect(
        etapaService.deletar("id-inexistente", TEST_ARENA_ID)
      ).rejects.toThrow("Etapa não encontrada");
    });

    it("deve lançar erro ao deletar etapa com inscritos", async () => {
      const etapa = createEtapaFixture({ totalInscritos: 5 });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.deletar(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("possui 5 jogador(es) inscrito(s)");
    });

    it("deve lançar erro ao deletar etapa com chaves geradas", async () => {
      const etapa = createEtapaFixture({
        totalInscritos: 0,
        chavesGeradas: true,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.deletar(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Não é possível excluir etapa após geração de chaves");
    });
  });

  describe("encerrarInscricoes", () => {
    it("deve encerrar inscrições com sucesso", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        maxJogadores: 16,
        totalInscritos: 16,
      });
      const etapaAtualizada = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ENCERRADAS,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockEtapaRepository.atualizarStatus.mockResolvedValue(etapaAtualizada);

      const result = await etapaService.encerrarInscricoes(
        TEST_ETAPA_ID,
        TEST_ARENA_ID
      );

      expect(mockEtapaRepository.atualizarStatus).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        StatusEtapa.INSCRICOES_ENCERRADAS
      );
      expect(result.status).toBe(StatusEtapa.INSCRICOES_ENCERRADAS);
    });

    it("deve lançar erro se inscrições não estão abertas", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ENCERRADAS,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.encerrarInscricoes(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Etapa não está com inscrições abertas");
    });

    it("não encerra se os inscritos não fecham o formato", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(
        createEtapaFixture({
          status: StatusEtapa.INSCRICOES_ABERTAS,
          formato: FormatoEtapa.REI_DA_PRAIA,
          maxJogadores: 16,
          totalInscritos: 10,
        })
      );

      await expect(
        etapaService.encerrarInscricoes(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow(new BadRequestError(
        "Rei da Praia precisa de um número de jogadores múltiplo de 4. Inscritos: 10. Válidos: 8 ou 12."
      ));
      expect(mockEtapaRepository.atualizarStatus).not.toHaveBeenCalled();
      expect(mockEtapaRepository.atualizar).not.toHaveBeenCalled();
    });

    it("com menos inscritos que o máximo, ajusta o máximo ao encerrar", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(
        createEtapaFixture({
          status: StatusEtapa.INSCRICOES_ABERTAS,
          maxJogadores: 16,
          totalInscritos: 12,
        })
      );
      mockEtapaRepository.atualizar.mockResolvedValue(
        createEtapaFixture({
          status: StatusEtapa.INSCRICOES_ENCERRADAS,
          maxJogadores: 12,
          totalInscritos: 12,
        })
      );

      const result = await etapaService.encerrarInscricoes(
        TEST_ETAPA_ID,
        TEST_ARENA_ID
      );

      expect(mockEtapaRepository.atualizar).toHaveBeenCalledWith(TEST_ETAPA_ID, {
        status: StatusEtapa.INSCRICOES_ENCERRADAS,
        maxJogadores: 12,
      });
      expect(mockEtapaRepository.atualizarStatus).not.toHaveBeenCalled();
      expect(result.maxJogadores).toBe(12);
    });

    it("etapa mista com gêneros desiguais não encerra", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(
        createEtapaFixture({
          status: StatusEtapa.INSCRICOES_ABERTAS,
          genero: GeneroJogador.MISTO,
          maxJogadores: 16,
          totalInscritos: 8,
        })
      );
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue([
        ...Array.from({ length: 5 }, () => ({ jogadorGenero: GeneroJogador.MASCULINO })),
        ...Array.from({ length: 3 }, () => ({ jogadorGenero: GeneroJogador.FEMININO })),
      ] as never);

      await expect(
        etapaService.encerrarInscricoes(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow(/mesmo número de homens e mulheres/);
      expect(mockEtapaRepository.atualizar).not.toHaveBeenCalled();
    });
  });

  describe("reabrirInscricoes", () => {
    it("deve reabrir inscrições com sucesso", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ENCERRADAS,
        chavesGeradas: false,
      });
      const etapaAtualizada = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockEtapaRepository.atualizarStatus.mockResolvedValue(etapaAtualizada);

      const result = await etapaService.reabrirInscricoes(
        TEST_ETAPA_ID,
        TEST_ARENA_ID
      );

      expect(mockEtapaRepository.atualizarStatus).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        StatusEtapa.INSCRICOES_ABERTAS
      );
      expect(result.status).toBe(StatusEtapa.INSCRICOES_ABERTAS);
    });

    it("deve lançar erro se inscrições não estão encerradas", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.reabrirInscricoes(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Etapa não está com inscrições encerradas");
    });

    it("deve lançar erro se chaves já foram geradas", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ENCERRADAS,
        chavesGeradas: true,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.reabrirInscricoes(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Não é possível reabrir inscrições após gerar chaves");
    });
  });

  describe("obterEstatisticas", () => {
    it("deve retornar estatísticas", async () => {
      const estatisticas = {
        totalEtapas: 10,
        inscricoesAbertas: 2,
        emAndamento: 1,
        finalizadas: 7,
        totalParticipacoes: 150,
      };

      mockEtapaRepository.obterEstatisticas.mockResolvedValue(estatisticas);

      const result = await etapaService.obterEstatisticas(TEST_ARENA_ID);

      expect(result).toEqual(estatisticas);
    });

    it("deve retornar zeros em caso de erro", async () => {
      mockEtapaRepository.obterEstatisticas.mockRejectedValue(
        new Error("Erro de conexão")
      );

      const result = await etapaService.obterEstatisticas(TEST_ARENA_ID);

      expect(result.totalEtapas).toBe(0);
      expect(result.inscricoesAbertas).toBe(0);
      expect(result.emAndamento).toBe(0);
      expect(result.finalizadas).toBe(0);
    });
  });

  describe("buscarInscricao", () => {
    it("deve retornar inscrição quando encontrada", async () => {
      const inscricao = createInscricaoFixture();
      mockInscricaoRepository.buscarPorIdEtapaArena.mockResolvedValue(inscricao);

      const result = await etapaService.buscarInscricao(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        inscricao.id
      );

      expect(result).toEqual(inscricao);
    });

    it("deve retornar null quando inscrição não encontrada", async () => {
      mockInscricaoRepository.buscarPorIdEtapaArena.mockResolvedValue(null);

      const result = await etapaService.buscarInscricao(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        "inscricao-inexistente"
      );

      expect(result).toBeNull();
    });
  });

  describe("listarInscricoes", () => {
    it("deve listar inscrições confirmadas", async () => {
      const inscricoes = [createInscricaoFixture()];
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue(inscricoes);

      const result = await etapaService.listarInscricoes(TEST_ETAPA_ID, TEST_ARENA_ID);

      expect(mockInscricaoRepository.buscarConfirmadas).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        TEST_ARENA_ID
      );
      expect(result).toHaveLength(1);
    });
  });

  describe("criar - validações adicionais", () => {
    it("deve lançar erro se data de realização não for posterior ao fim das inscrições", async () => {
      const dataInicio = new Date();
      dataInicio.setDate(dataInicio.getDate() + 1);

      const dataFim = new Date();
      dataFim.setDate(dataFim.getDate() + 10);

      const dataRealizacao = new Date();
      dataRealizacao.setDate(dataRealizacao.getDate() + 5); // Antes do dataFim

      const dadosInvalidos = createCriarEtapaDTO({
        dataInicio: dataInicio.toISOString(),
        dataFim: dataFim.toISOString(),
        dataRealizacao: dataRealizacao.toISOString(),
      });

      await expect(
        etapaService.criar(TEST_ARENA_ID, TEST_ADMIN_ID, dadosInvalidos)
      ).rejects.toThrow("Data de realização deve ser posterior ao fim das inscrições");
    });
  });

  describe("atualizar - validações adicionais", () => {
    it("deve lançar erro ao alterar gênero com inscritos", async () => {
      const etapa = createEtapaFixture({
        chavesGeradas: false,
        totalInscritos: 5,
        genero: GeneroJogador.MASCULINO,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
          genero: GeneroJogador.FEMININO,
        })
      ).rejects.toThrow(
        "Não é possível alterar o gênero da etapa após ter inscritos"
      );
    });

    it("deve lançar erro ao diminuir maxJogadores abaixo dos inscritos", async () => {
      const etapa = createEtapaFixture({
        chavesGeradas: false,
        totalInscritos: 12,
        maxJogadores: 16,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
          maxJogadores: 8,
        })
      ).rejects.toThrow("Não é possível reduzir para 8 jogadores. A etapa já possui 12 jogador(es) inscrito(s).");
    });

    it("deve recalcular grupos ao alterar maxJogadores", async () => {
      const etapa = createEtapaFixture({
        chavesGeradas: false,
        totalInscritos: 0,
        maxJogadores: 16,
      });
      const etapaAtualizada = createEtapaFixture({
        maxJogadores: 32,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockEtapaRepository.atualizar.mockResolvedValue(etapaAtualizada);

      await etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
        maxJogadores: 32,
      });

      expect(mockEtapaRepository.atualizar).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        expect.objectContaining({
          maxJogadores: 32,
        })
      );
    });

    it("deve converter datas ao atualizar", async () => {
      const etapa = createEtapaFixture({
        chavesGeradas: false,
        totalInscritos: 0,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockEtapaRepository.atualizar.mockResolvedValue(etapa);

      const novaDataInicio = new Date();
      novaDataInicio.setDate(novaDataInicio.getDate() + 5);

      await etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
        dataInicio: novaDataInicio.toISOString(),
      });

      expect(mockEtapaRepository.atualizar).toHaveBeenCalled();
    });
  });

  describe("deletar - erro genérico", () => {
    it("deve lançar erro genérico em falha inesperada", async () => {
      const etapa = createEtapaFixture({
        totalInscritos: 0,
        chavesGeradas: false,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockCabecaDeChaveService.deletarPorEtapa.mockResolvedValue(0);
      mockEtapaRepository.deletar.mockRejectedValue(new Error("Erro de conexão"));

      await expect(
        etapaService.deletar(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Falha ao deletar etapa");
    });
  });

  describe("inscreverJogador - validação de gênero", () => {
    it("deve lançar erro se gênero do jogador não corresponde", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        genero: GeneroJogador.FEMININO,
      });
      const jogador = createJogadorFixture({
        genero: GeneroJogador.MASCULINO,
        nivel: NivelJogador.INTERMEDIARIO,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: TEST_IDS.jogador1,
        })
      ).rejects.toThrow("Este jogador não pode se inscrever nesta etapa");
    });
  });

  describe("encerrarInscricoes - etapa não encontrada", () => {
    it("deve lançar erro se etapa não encontrada", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(null);

      await expect(
        etapaService.encerrarInscricoes(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Etapa não encontrada");
    });
  });

  describe("reabrirInscricoes - etapa não encontrada", () => {
    it("deve lançar erro se etapa não encontrada", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(null);

      await expect(
        etapaService.reabrirInscricoes(TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Etapa não encontrada");
    });
  });

  describe("inscreverJogador - TEAMS misto", () => {
    it("deve lançar erro se limite de masculinos atingido em TEAMS misto", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        formato: FormatoEtapa.TEAMS,
        genero: GeneroJogador.MISTO,
        maxJogadores: 8, // 4 de cada gênero
        totalInscritos: 4,
      });
      const jogador = createJogadorFixture({
        genero: GeneroJogador.MASCULINO,
        nivel: NivelJogador.INTERMEDIARIO,
      });

      // 4 masculinos já inscritos
      const inscricoesExistentes = Array.from({ length: 4 }, (_, i) =>
        createInscricaoFixture({
          id: `inscricao-${i}`,
          jogadorId: `jogador-${i}`,
          jogadorGenero: GeneroJogador.MASCULINO,
        })
      );

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);
      mockInscricaoRepository.jogadorInscrito.mockResolvedValue(false);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue(inscricoesExistentes);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: TEST_IDS.jogador1,
        })
      ).rejects.toThrow("Limite de jogadores masculinos atingido");
    });

    it("deve lançar erro se limite de femininas atingido em TEAMS misto", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        formato: FormatoEtapa.TEAMS,
        genero: GeneroJogador.MISTO,
        maxJogadores: 8, // 4 de cada gênero
        totalInscritos: 4,
      });
      const jogador = createJogadorFixture({
        genero: GeneroJogador.FEMININO,
        nivel: NivelJogador.INTERMEDIARIO,
      });

      // 4 femininas já inscritas
      const inscricoesExistentes = Array.from({ length: 4 }, (_, i) =>
        createInscricaoFixture({
          id: `inscricao-${i}`,
          jogadorId: `jogador-${i}`,
          jogadorGenero: GeneroJogador.FEMININO,
        })
      );

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);
      mockInscricaoRepository.jogadorInscrito.mockResolvedValue(false);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue(inscricoesExistentes);

      await expect(
        etapaService.inscreverJogador(TEST_ETAPA_ID, TEST_ARENA_ID, {
          jogadorId: TEST_IDS.jogador1,
        })
      ).rejects.toThrow("Limite de jogadoras femininas atingido");
    });
  });

  describe("inscreverJogadoresEmLote", () => {
    it("deve inscrever múltiplos jogadores com sucesso", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        totalInscritos: 0,
        maxJogadores: 16,
      });

      const jogador1 = createJogadorFixture({ id: "j1", nome: "Jogador 1" });
      const jogador2 = createJogadorFixture({ id: "j2", nome: "Jogador 2" });
      const inscricoes = [
        createInscricaoFixture({ id: "i1", jogadorId: "j1" }),
        createInscricaoFixture({ id: "i2", jogadorId: "j2" }),
      ];

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue([]);
      mockJogadorRepository.buscarPorIdEArena
        .mockResolvedValueOnce(jogador1)
        .mockResolvedValueOnce(jogador2);
      mockInscricaoRepository.criarEmLote.mockResolvedValue(inscricoes);

      const result = await etapaService.inscreverJogadoresEmLote(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        ["j1", "j2"]
      );

      expect(result.inscricoes).toHaveLength(2);
      expect(result.erros).toHaveLength(0);
      expect(mockEtapaRepository.definirInscritos).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        ["j1", "j2"],
        2
      );
    });

    it("deve retornar erros para jogadores não encontrados", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        totalInscritos: 0,
        maxJogadores: 16,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue([]);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(null);

      const result = await etapaService.inscreverJogadoresEmLote(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        ["j-inexistente"]
      );

      expect(result.inscricoes).toHaveLength(0);
      expect(result.erros).toHaveLength(1);
      expect(result.erros[0].erro).toBe("Jogador não encontrado");
    });

    it("deve lançar erro se etapa não encontrada", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(null);

      await expect(
        etapaService.inscreverJogadoresEmLote(TEST_ETAPA_ID, TEST_ARENA_ID, ["j1"])
      ).rejects.toThrow("Etapa não encontrada");
    });

    it("deve lançar erro se inscrições não estão abertas", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ENCERRADAS,
      });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.inscreverJogadoresEmLote(TEST_ETAPA_ID, TEST_ARENA_ID, ["j1"])
      ).rejects.toThrow("Inscrições não estão abertas para esta etapa");
    });

    it("deve lançar erro se não há vagas suficientes", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        totalInscritos: 15,
        maxJogadores: 16,
      });
      const inscricoesExistentes = Array.from({ length: 15 }, (_, i) =>
        createInscricaoFixture({ id: `i${i}`, jogadorId: `j${i}` })
      );

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue(inscricoesExistentes);

      await expect(
        etapaService.inscreverJogadoresEmLote(TEST_ETAPA_ID, TEST_ARENA_ID, ["j1", "j2"])
      ).rejects.toThrow("Apenas 1 vagas disponíveis");
    });

    it("deve retornar erro para jogador já inscrito", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        totalInscritos: 1,
        maxJogadores: 16,
      });

      const jogador = createJogadorFixture({ id: "j1" });
      const inscricoesExistentes = [createInscricaoFixture({ jogadorId: "j1" })];

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue(inscricoesExistentes);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);

      const result = await etapaService.inscreverJogadoresEmLote(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        ["j1"]
      );

      expect(result.erros).toHaveLength(1);
      expect(result.erros[0].erro).toBe("Jogador já está inscrito");
    });

    it("deve retornar erro para nível incompatível", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        nivel: NivelJogador.AVANCADO,
      });
      const jogador = createJogadorFixture({
        id: "j1",
        nivel: NivelJogador.INICIANTE,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue([]);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);

      const result = await etapaService.inscreverJogadoresEmLote(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        ["j1"]
      );

      expect(result.erros).toHaveLength(1);
      expect(result.erros[0].erro).toContain("Nível incompatível");
    });

    it("deve retornar erro para gênero incompatível", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        genero: GeneroJogador.FEMININO,
      });
      const jogador = createJogadorFixture({
        id: "j1",
        genero: GeneroJogador.MASCULINO,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue([]);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogador);

      const result = await etapaService.inscreverJogadoresEmLote(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        ["j1"]
      );

      expect(result.erros).toHaveLength(1);
      expect(result.erros[0].erro).toContain("Gênero incompatível");
    });

    it("deve verificar proporção de gênero em TEAMS misto", async () => {
      const etapa = createEtapaFixture({
        status: StatusEtapa.INSCRICOES_ABERTAS,
        formato: FormatoEtapa.TEAMS,
        genero: GeneroJogador.MISTO,
        maxJogadores: 8, // 4 masc + 4 fem
      });

      // 4 masculinos já inscritos
      const inscricoesExistentes = Array.from({ length: 4 }, (_, i) =>
        createInscricaoFixture({
          jogadorId: `j-masc-${i}`,
          jogadorGenero: GeneroJogador.MASCULINO,
        })
      );

      const jogadorMasc = createJogadorFixture({
        id: "j-novo-masc",
        genero: GeneroJogador.MASCULINO,
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarConfirmadas.mockResolvedValue(inscricoesExistentes);
      mockJogadorRepository.buscarPorIdEArena.mockResolvedValue(jogadorMasc);

      const result = await etapaService.inscreverJogadoresEmLote(
        TEST_ETAPA_ID,
        TEST_ARENA_ID,
        ["j-novo-masc"]
      );

      expect(result.erros).toHaveLength(1);
      expect(result.erros[0].erro).toContain("Limite de jogadores masculinos");
    });
  });

  describe("cancelarInscricoesEmLote", () => {
    it("deve cancelar múltiplas inscrições com sucesso", async () => {
      const etapa = createEtapaFixture({ chavesGeradas: false });
      const inscricoes = [
        createInscricaoFixture({ id: "i1", jogadorId: "j1" }),
        createInscricaoFixture({ id: "i2", jogadorId: "j2" }),
      ];

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarPorIds.mockResolvedValue(inscricoes);
      mockInscricaoRepository.cancelarEmLote.mockResolvedValue(undefined);
      mockEtapaRepository.decrementarInscritosEmLote.mockResolvedValue(undefined);

      const result = await etapaService.cancelarInscricoesEmLote(
        ["i1", "i2"],
        TEST_ETAPA_ID,
        TEST_ARENA_ID
      );

      expect(result.canceladas).toBe(2);
      // Quem saiu deixa de ser cabeça de chave
      expect(mockCabecaDeChaveService.removerSeExistirem).toHaveBeenCalledWith(
        TEST_ARENA_ID,
        TEST_ETAPA_ID,
        ["j1", "j2"]
      );
    });

    it("deve retornar erros para inscrições não encontradas", async () => {
      const etapa = createEtapaFixture({ chavesGeradas: false });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockInscricaoRepository.buscarPorIds.mockResolvedValue([]);

      const result = await etapaService.cancelarInscricoesEmLote(
        ["i-inexistente"],
        TEST_ETAPA_ID,
        TEST_ARENA_ID
      );

      expect(result.canceladas).toBe(0);
      expect(result.erros).toHaveLength(1);
      expect(result.erros[0]).toContain("não encontrada");
    });

    it("deve lançar erro se etapa não encontrada", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(null);

      await expect(
        etapaService.cancelarInscricoesEmLote(["i1"], TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Etapa não encontrada");
    });

    it("deve lançar erro se chaves já foram geradas", async () => {
      const etapa = createEtapaFixture({ chavesGeradas: true });
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);

      await expect(
        etapaService.cancelarInscricoesEmLote(["i1"], TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow("Não é possível cancelar inscrições após geração de chaves");
    });

    it("com inscrições encerradas não cancela: precisa reabrir", async () => {
      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(
        createEtapaFixture({ status: StatusEtapa.INSCRICOES_ENCERRADAS })
      );

      await expect(
        etapaService.cancelarInscricoesEmLote(["i1"], TEST_ETAPA_ID, TEST_ARENA_ID)
      ).rejects.toThrow(
        new BadRequestError(
          "Inscrições encerradas: reabra as inscrições para remover jogadores"
        )
      );
      expect(mockInscricaoRepository.buscarPorIds).not.toHaveBeenCalled();
    });
  });

  describe("atualizar - recalcular grupos", () => {
    it("deve recalcular grupos corretamente ao aumentar para mais de 5 duplas", async () => {
      const etapa = createEtapaFixture({
        chavesGeradas: false,
        totalInscritos: 0,
        maxJogadores: 8, // 4 duplas
      });
      const etapaAtualizada = createEtapaFixture({
        maxJogadores: 12, // 6 duplas -> precisa de 2 grupos
      });

      mockEtapaRepository.buscarPorIdEArena.mockResolvedValue(etapa);
      mockEtapaRepository.atualizar.mockResolvedValue(etapaAtualizada);

      await etapaService.atualizar(TEST_ETAPA_ID, TEST_ARENA_ID, {
        maxJogadores: 12,
      });

      expect(mockEtapaRepository.atualizar).toHaveBeenCalledWith(
        TEST_ETAPA_ID,
        expect.objectContaining({
          maxJogadores: 12,
          jogadoresPorGrupo: 3,
        })
      );
      // A quantidade de grupos depende do formato: não é gravada
      expect(mockEtapaRepository.atualizar.mock.calls[0][1]).not.toHaveProperty(
        "qtdGrupos"
      );
    });
  });
});
