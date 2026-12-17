/**
 * Service orquestrador para geração de chaves
 *
 * Services utilizados:
 * - DuplaService: formação de duplas
 * - GrupoService: criação de grupos
 * - PartidaGrupoService: partidas da fase de grupos
 * - EliminatoriaService: fase eliminatória
 * - ClassificacaoService: cálculos de classificação
 */

import { Etapa, FaseEtapa, FormatoEtapa, StatusEtapa } from "../models/Etapa";
import { Dupla } from "../models/Dupla";
import { Grupo } from "../models/Grupo";
import { Partida, StatusPartida } from "../models/Partida";
import { Jogador } from "../models/Jogador";
import { ConfrontoEliminatorio, TipoFase } from "../models/Eliminatoria";
import { BadRequestError } from "../utils/errors";
import {
  FormacaoDupla,
  ordenarCabecasDeChave,
} from "../utils/cabecasDuplaManual";

// Services especializados
import duplaService, { IDuplaService } from "./DuplaService";
import grupoService, { IGrupoService } from "./GrupoService";
import partidaGrupoService, {
  IPartidaGrupoService,
} from "./PartidaGrupoService";
import {
  ResultadoPartidaLoteDTO,
  RegistrarResultadosEmLoteResponse,
} from "../models/Partida";
import eliminatoriaService, {
  IEliminatoriaService,
} from "./EliminatoriaService";
import etapaService from "./EtapaService";
import estatisticasJogadorService from "./EstatisticasJogadorService";
import historicoDuplaService from "./HistoricoDuplaService";
import desempateService from "./DesempateService";
import logger from "../utils/logger";

// Repositories
import { IEtapaRepository } from "../repositories/interfaces/IEtapaRepository";
import { IPartidaRepository } from "../repositories/interfaces/IPartidaRepository";
import { IPartidaReiDaPraiaRepository } from "../repositories/interfaces/IPartidaReiDaPraiaRepository";
import { IEstatisticasJogadorRepository } from "../repositories/interfaces/IEstatisticasJogadorRepository";
import { duplaRepository } from "../repositories/firebase/DuplaRepository";
import { etapaRepository } from "../repositories/firebase/EtapaRepository";
import { partidaRepository } from "../repositories/firebase/PartidaRepository";
import { partidaReiDaPraiaRepository } from "../repositories/firebase/PartidaReiDaPraiaRepository";
import { estatisticasJogadorRepository } from "../repositories/firebase/EstatisticasJogadorRepository";

/**
 * Interface para injeção de dependência
 */
export interface IChaveService {
  gerarChaves(
    etapaId: string,
    arenaId: string
  ): Promise<{ duplas: Dupla[]; grupos: Grupo[]; partidas: Partida[] }>;

  gerarChavesComDuplasManual(
    etapaId: string,
    arenaId: string,
    formacoes: FormacaoDupla[]
  ): Promise<{ duplas: Dupla[]; grupos: Grupo[]; partidas: Partida[] }>;

  excluirChaves(etapaId: string, arenaId: string): Promise<void>;

  registrarResultadosEmLote(
    arenaId: string,
    resultados: ResultadoPartidaLoteDTO[]
  ): Promise<RegistrarResultadosEmLoteResponse>;

  gerarFaseEliminatoria(
    etapaId: string,
    arenaId: string,
    classificadosPorGrupo?: number
  ): Promise<{ confrontos: ConfrontoEliminatorio[] }>;

  registrarResultadoEliminatorio(
    confrontoId: string,
    arenaId: string,
    placar: { numero: number; gamesDupla1: number; gamesDupla2: number }[]
  ): Promise<void>;

  cancelarFaseEliminatoria(etapaId: string, arenaId: string): Promise<void>;

  // Métodos de busca
  buscarDuplas(etapaId: string, arenaId: string): Promise<Dupla[]>;
  buscarGrupos(etapaId: string, arenaId: string): Promise<Grupo[]>;
  buscarPartidas(etapaId: string, arenaId: string): Promise<Partida[]>;
  buscarConfrontosEliminatorios(
    etapaId: string,
    arenaId: string,
    fase?: TipoFase
  ): Promise<ConfrontoEliminatorio[]>;
}

/**
 * ChaveService - Orquestrador
 * Coordena os services especializados para operações complexas
 */
export class ChaveService implements IChaveService {
  constructor(
    private duplas: IDuplaService = duplaService,
    private grupos: IGrupoService = grupoService,
    private partidasGrupo: IPartidaGrupoService = partidaGrupoService,
    private eliminatoria: IEliminatoriaService = eliminatoriaService,
    private etapas: IEtapaRepository = etapaRepository,
    private partidas: IPartidaRepository = partidaRepository,
    private partidasReiDaPraia: IPartidaReiDaPraiaRepository = partidaReiDaPraiaRepository,
    private estatisticas: IEstatisticasJogadorRepository = estatisticasJogadorRepository
  ) {}

  /**
   * Gerar chaves completas (duplas + grupos + partidas)
   *
   * FLUXO:
   * Validar etapa
   * Formar duplas (respeitando cabeças de chave)
   * Criar estatísticas dos jogadores
   * Criar grupos (distribuindo cabeças uniformemente)
   * Gerar partidas (todos contra todos)
   * Atualizar status da etapa
   */
  async gerarChaves(
    etapaId: string,
    arenaId: string
  ): Promise<{ duplas: Dupla[]; grupos: Grupo[]; partidas: Partida[] }> {
    try {
      // Validar etapa
      const etapa = await etapaService.buscarPorId(etapaId, arenaId);
      if (!etapa) {
        throw new Error("Etapa não encontrada");
      }
      if (etapa.formato === FormatoEtapa.REI_DA_PRAIA) {
        throw new BadRequestError(
          "Esta etapa é do formato Rei da Praia. Use a rota /rei-da-praia/gerar-chaves"
        );
      }
      this.validarEtapaParaGeracaoChaves(etapa);

      // Buscar inscrições
      const inscricoes = await etapaService.listarInscricoes(etapaId, arenaId);

      // Formar duplas (passa tipoFormacaoDupla e genero se houver)
      const duplas = await this.duplas.formarDuplasComCabecasDeChave(
        etapaId,
        etapa.nome,
        arenaId,
        inscricoes,
        etapa.tipoFormacaoDupla,
        etapa.genero
      );

      // Criar estatísticas dos jogadores
      const estatisticasDTOs = duplas.flatMap((dupla) => [
        {
          etapaId,
          arenaId,
          jogadorId: dupla.jogador1Id,
          jogadorNome: dupla.jogador1Nome,
          jogadorNivel: dupla.jogador1Nivel,
          jogadorGenero: dupla.jogador1Genero,
          grupoId: dupla.grupoId,
          grupoNome: dupla.grupoNome,
        },
        {
          etapaId,
          arenaId,
          jogadorId: dupla.jogador2Id,
          jogadorNome: dupla.jogador2Nome,
          jogadorNivel: dupla.jogador2Nivel,
          jogadorGenero: dupla.jogador2Genero,
          grupoId: dupla.grupoId,
          grupoNome: dupla.grupoNome,
        },
      ]);
      await estatisticasJogadorService.criarEmLote(estatisticasDTOs);

      // Criar grupos
      const grupos = await this.grupos.criarGrupos(
        etapaId,
        arenaId,
        duplas,
        etapa.jogadoresPorGrupo,
        etapa.grupoUnico
      );

      // Gerar partidas
      const partidas = await this.partidasGrupo.gerarPartidas(
        etapaId,
        arenaId,
        grupos
      );

      // Atualizar status da etapa
      await this.etapas.marcarChavesGeradas(etapaId, true);

      logger.info("Chaves geradas com sucesso", {
        etapaId,
        inscritos: inscricoes.length,
        duplas: duplas.length,
        grupos: grupos.length,
        partidas: partidas.length,
      });

      return { duplas, grupos, partidas };
    } catch (error: any) {
      logger.error("Erro ao gerar chaves", { etapaId, arenaId }, error);
      throw error;
    }
  }


  /**
   * Gerar chaves com duplas formadas manualmente
   *
   * FLUXO:
   * Validar etapa
   * Usar duplas fornecidas pelo organizador (sem sorteio)
   * Criar estatísticas dos jogadores
   * Criar grupos (distribuindo duplas)
   * Gerar partidas (todos contra todos)
   * Atualizar status da etapa
   */
  async gerarChavesComDuplasManual(
    etapaId: string,
    arenaId: string,
    formacoes: FormacaoDupla[]
  ): Promise<{ duplas: Dupla[]; grupos: Grupo[]; partidas: Partida[] }> {
    try {
      // Validar etapa
      const etapa = await etapaService.buscarPorId(etapaId, arenaId);
      if (!etapa) {
        throw new Error("Etapa não encontrada");
      }
      this.validarEtapaParaGeracaoChaves(etapa);

      // Cabeças de chave conferidas antes de gravar qualquer coisa
      const cabecas = ordenarCabecasDeChave(formacoes, etapa.grupoUnico);

      // Buscar inscrições
      const inscricoes = await etapaService.listarInscricoes(etapaId, arenaId);

      // Formar duplas manualmente (sem sorteio)
      const duplas = await this.duplas.formarDuplasManualmente(
        etapaId,
        etapa.nome,
        arenaId,
        inscricoes,
        formacoes,
        etapa.genero
      );

      // Criar estatísticas dos jogadores
      const estatisticasDTOs = duplas.flatMap((dupla) => [
        {
          etapaId,
          arenaId,
          jogadorId: dupla.jogador1Id,
          jogadorNome: dupla.jogador1Nome,
          jogadorNivel: dupla.jogador1Nivel,
          jogadorGenero: dupla.jogador1Genero,
          grupoId: dupla.grupoId,
          grupoNome: dupla.grupoNome,
        },
        {
          etapaId,
          arenaId,
          jogadorId: dupla.jogador2Id,
          jogadorNome: dupla.jogador2Nome,
          jogadorNivel: dupla.jogador2Nivel,
          jogadorGenero: dupla.jogador2Genero,
          grupoId: dupla.grupoId,
          grupoNome: dupla.grupoNome,
        },
      ]);
      await estatisticasJogadorService.criarEmLote(estatisticasDTOs);

      // Cabeças: a dupla criada com os mesmos jogadores, na ordem escolhida
      const mesmaDupla = (dupla: Dupla, formacao: FormacaoDupla) => {
        const ids = [dupla.jogador1Id, dupla.jogador2Id];
        return ids.includes(formacao.jogador1Id) && ids.includes(formacao.jogador2Id);
      };
      const cabecasDuplaIds = cabecas
        .map((c) => duplas.find((d) => mesmaDupla(d, c))?.id)
        .filter((id): id is string => Boolean(id));

      // Criar grupos (cada cabeça num grupo diferente)
      const grupos = await this.grupos.criarGrupos(
        etapaId,
        arenaId,
        duplas,
        etapa.jogadoresPorGrupo,
        etapa.grupoUnico,
        cabecasDuplaIds
      );

      // Gerar partidas
      const partidas = await this.partidasGrupo.gerarPartidas(
        etapaId,
        arenaId,
        grupos
      );

      // Atualizar status da etapa
      await this.etapas.marcarChavesGeradas(etapaId, true);

      logger.info("Chaves geradas com duplas manuais", {
        etapaId,
        inscritos: inscricoes.length,
        duplas: duplas.length,
        grupos: grupos.length,
        partidas: partidas.length,
      });

      return { duplas, grupos, partidas };
    } catch (error: any) {
      logger.error("Erro ao gerar chaves com duplas manuais", { etapaId, arenaId }, error);
      throw error;
    }
  }

  /**
   * Validar etapa para geração de chaves
   */
  private validarEtapaParaGeracaoChaves(etapa: Etapa): void {
    if (etapa.status !== StatusEtapa.INSCRICOES_ENCERRADAS) {
      throw new Error("Inscrições devem estar encerradas para gerar chaves");
    }

    if (etapa.chavesGeradas) {
      throw new Error("Chaves já foram geradas para esta etapa");
    }

    if (etapa.totalInscritos < 4) {
      throw new Error("Necessário no mínimo 4 jogadores inscritos");
    }

    if (etapa.totalInscritos % 2 !== 0) {
      throw new Error("Número de jogadores deve ser par");
    }

    if (etapa.totalInscritos !== etapa.maxJogadores) {
      throw new Error(
        `Esta etapa está configurada para ${etapa.maxJogadores} jogadores, mas possui apenas ${etapa.totalInscritos} inscrito(s). ` +
          `Para gerar chaves com menos jogadores, primeiro edite a etapa e ajuste o número máximo de jogadores para ${etapa.totalInscritos}.`
      );
    }
  }

  /**
   * Excluir todas as chaves da etapa
   */
  async excluirChaves(etapaId: string, arenaId: string): Promise<void> {
    try {
      const etapa = await etapaService.buscarPorId(etapaId, arenaId);

      if (!etapa) {
        throw new Error("Etapa não encontrada");
      }

      if (!etapa.chavesGeradas) {
        throw new Error("Esta etapa não possui chaves geradas");
      }

      // Cancelar fase eliminatória se existir (precisa rodar primeiro)
      try {
        await this.eliminatoria.cancelarFaseEliminatoria(etapaId, arenaId);
      } catch {
        // Ignorar se não existir fase eliminatória
      }

      // Executar todas as deleções em paralelo (são independentes)
      await Promise.all([
        this.partidas.deletarPorFase(etapaId, arenaId, FaseEtapa.GRUPOS),
        this.grupos.deletarPorEtapa(etapaId, arenaId),
        this.duplas.deletarPorEtapa(etapaId, arenaId),
        this.partidasReiDaPraia.deletarPorEtapa(etapaId, arenaId),
        this.estatisticas.deletarPorEtapa(etapaId, arenaId),
        historicoDuplaService.limparDaEtapa(arenaId, etapaId),
        desempateService.limpar(etapaId),
      ]);

      // Atualizar etapa
      await this.etapas.marcarChavesGeradas(etapaId, false);

      logger.info("Chaves excluídas", { etapaId, arenaId });
    } catch (error: any) {
      logger.error("Erro ao excluir chaves", { etapaId, arenaId }, error);
      throw error;
    }
  }

  /**
   * Registrar múltiplos resultados de partidas em lote
   */
  async registrarResultadosEmLote(
    arenaId: string,
    resultados: ResultadoPartidaLoteDTO[]
  ): Promise<RegistrarResultadosEmLoteResponse> {
    return this.partidasGrupo.registrarResultadosEmLote(arenaId, resultados);
  }

  /**
   * Gerar fase eliminatória
   */
  async gerarFaseEliminatoria(
    etapaId: string,
    arenaId: string,
    classificadosPorGrupo: number = 2
  ): Promise<{ confrontos: ConfrontoEliminatorio[] }> {
    await desempateService.garantirSemEmpatesPendentes(
      etapaId,
      "gerar a fase eliminatória"
    );

    return this.eliminatoria.gerarFaseEliminatoria(
      etapaId,
      arenaId,
      classificadosPorGrupo
    );
  }

  /**
   * Registrar resultado de confronto eliminatório
   */
  async registrarResultadoEliminatorio(
    confrontoId: string,
    arenaId: string,
    placar: { numero: number; gamesDupla1: number; gamesDupla2: number }[]
  ): Promise<void> {
    await this.eliminatoria.registrarResultado(confrontoId, arenaId, placar);
  }

  /**
   * Cancelar fase eliminatória
   */
  async cancelarFaseEliminatoria(
    etapaId: string,
    arenaId: string
  ): Promise<void> {
    await this.eliminatoria.cancelarFaseEliminatoria(etapaId, arenaId);
  }

  // ==================== MÉTODOS DE BUSCA ====================

  /**
   * Buscar duplas de uma etapa
   */
  async buscarDuplas(etapaId: string, arenaId: string): Promise<Dupla[]> {
    return this.duplas.buscarPorEtapa(etapaId, arenaId);
  }

  /**
   * Buscar grupos de uma etapa
   */
  async buscarGrupos(etapaId: string, arenaId: string): Promise<Grupo[]> {
    return this.grupos.buscarPorEtapa(etapaId, arenaId);
  }

  /**
   * Buscar partidas de uma etapa
   */
  async buscarPartidas(etapaId: string, arenaId: string): Promise<Partida[]> {
    return this.partidasGrupo.buscarPorEtapa(etapaId, arenaId);
  }

  /**
   * Buscar confrontos eliminatórios
   */
  async buscarConfrontosEliminatorios(
    etapaId: string,
    arenaId: string,
    fase?: TipoFase
  ): Promise<ConfrontoEliminatorio[]> {
    return this.eliminatoria.buscarConfrontos(etapaId, arenaId, fase);
  }

  /**
   * Substituir jogador em uma etapa Dupla Fixa
   * Só permite se nenhuma partida da dupla foi jogada
   */
  async substituirJogador(
    etapaId: string,
    arenaId: string,
    jogadorAntigoId: string,
    jogadorNovo: Jogador
  ): Promise<void> {
    try {
      logger.info("Iniciando substituição de jogador na Dupla Fixa", {
        etapaId,
        jogadorAntigoId,
        jogadorNovoId: jogadorNovo.id,
      });

      // 1. Buscar a dupla do jogador antigo
      const dupla = await duplaRepository.buscarPorJogador(etapaId, jogadorAntigoId);
      if (!dupla) {
        throw new BadRequestError("Jogador antigo não encontrado em nenhuma dupla");
      }

      // 2. Verificar se alguma partida da dupla já foi jogada
      const partidasDaDupla = await this.partidas.buscarPorDupla(etapaId, dupla.id);
      const partidasJogadas = partidasDaDupla.filter(
        (p) => p.status !== StatusPartida.AGENDADA
      );

      if (partidasJogadas.length > 0) {
        throw new BadRequestError(
          "Não é possível substituir jogador pois já existem partidas jogadas"
        );
      }

      // 3. Determinar qual posição o jogador ocupa na dupla
      const isJogador1 = dupla.jogador1Id === jogadorAntigoId;

      // 4. Atualizar a dupla com o novo jogador
      const atualizacaoDupla: Partial<Dupla> = {};
      if (isJogador1) {
        atualizacaoDupla.jogador1Id = jogadorNovo.id;
        atualizacaoDupla.jogador1Nome = jogadorNovo.nome;
        atualizacaoDupla.jogador1Nivel = jogadorNovo.nivel;
        atualizacaoDupla.jogador1Genero = jogadorNovo.genero;
      } else {
        atualizacaoDupla.jogador2Id = jogadorNovo.id;
        atualizacaoDupla.jogador2Nome = jogadorNovo.nome;
        atualizacaoDupla.jogador2Nivel = jogadorNovo.nivel;
        atualizacaoDupla.jogador2Genero = jogadorNovo.genero;
      }

      await duplaRepository.atualizar(dupla.id, atualizacaoDupla);

      // 5. Atualizar o nome da dupla nas partidas
      const novoNomeDupla = isJogador1
        ? `${jogadorNovo.nome} & ${dupla.jogador2Nome}`
        : `${dupla.jogador1Nome} & ${jogadorNovo.nome}`;

      for (const partida of partidasDaDupla) {
        const atualizacaoPartida: Partial<Partida> = {};

        if (partida.dupla1Id === dupla.id) {
          atualizacaoPartida.dupla1Nome = novoNomeDupla;
        } else if (partida.dupla2Id === dupla.id) {
          atualizacaoPartida.dupla2Nome = novoNomeDupla;
        }

        if (Object.keys(atualizacaoPartida).length > 0) {
          await this.partidas.atualizar(partida.id, atualizacaoPartida);
        }
      }

      // 6. Criar estatísticas para o jogador novo
      await estatisticasJogadorService.criar({
        etapaId,
        arenaId,
        jogadorId: jogadorNovo.id,
        jogadorNome: jogadorNovo.nome,
        jogadorNivel: jogadorNovo.nivel,
        jogadorGenero: jogadorNovo.genero,
        grupoId: dupla.grupoId,
        grupoNome: dupla.grupoNome,
      });

      // 7. Deletar estatísticas do jogador antigo
      const estatisticaAntigo = await this.estatisticas.buscarPorJogadorEEtapa(
        jogadorAntigoId,
        etapaId
      );
      if (estatisticaAntigo) {
        await this.estatisticas.deletar(estatisticaAntigo.id);
      }

      logger.info("Substituição de jogador concluída na Dupla Fixa", {
        etapaId,
        duplaId: dupla.id,
        jogadorAntigoId,
        jogadorNovoId: jogadorNovo.id,
        partidasAtualizadas: partidasDaDupla.length,
      });
    } catch (error: any) {
      logger.error(
        "Erro ao substituir jogador na Dupla Fixa",
        { etapaId, jogadorAntigoId, jogadorNovoId: jogadorNovo.id },
        error
      );
      throw error;
    }
  }
}

// Exportar instância padrão
export default new ChaveService();
