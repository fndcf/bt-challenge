/**
 * Responsabilidade única: Compor hooks especializados para gerenciar página de detalhes
 */

import { useCallback } from "react";
import { useEtapaData, type EtapaComInscricoes } from "./useEtapaData";
import { useEtapaInscricoes, type ComLoading } from "./useEtapaInscricoes";
import { useEtapaChaves } from "./useEtapaChaves";
import { useEtapaUI, type AbaEtapa } from "./useEtapaUI";
import { FormacaoManualEquipeDTO } from "@/types/teams";
import { FormacaoDuplaManual } from "@/types/etapa";

export type { EtapaComInscricoes, AbaEtapa };

interface UseDetalhesEtapaReturn {
  // Estado de dados
  etapa: EtapaComInscricoes | null;
  loading: boolean;
  error: string;

  // Flags derivadas
  isReiDaPraia: boolean;
  isSuperX: boolean;
  isTeams: boolean;
  progresso: number;
  todasPartidasFinalizadas: boolean;

  // Estado de UI
  abaAtiva: AbaEtapa;
  modalInscricaoAberto: boolean;
  modalConfirmacaoAberto: boolean;

  // Actions - Dados
  carregarEtapa: () => Promise<void>;

  // Actions - Inscrições
  handleAbrirInscricoes: () => Promise<void>;
  handleEncerrarInscricoes: () => Promise<void>;
  handleFinalizarEtapa: () => Promise<void>;
  handleCancelarInscricao: (
    inscricaoId: string,
    jogadorNome: string
  ) => Promise<void>;
  handleCancelarMultiplosInscricoes: (inscricaoIds: string[]) => Promise<void>;

  // Actions - Chaves
  handleGerarChaves: () => Promise<void>;
  handleGerarChavesManual: (
    formacoes: FormacaoManualEquipeDTO[]
  ) => Promise<void>;
  handleGerarDuplasManual: (
    formacoes: FormacaoDuplaManual[]
  ) => Promise<void>;
  handleApagarChaves: () => Promise<void>;
  isFormacaoManual: boolean;
  isFormacaoManualDupla: boolean;

  // UI Handlers
  setAbaAtiva: (aba: AbaEtapa) => void;
  setModalInscricaoAberto: (aberto: boolean) => void;
  setModalConfirmacaoAberto: (aberto: boolean) => void;
}

/**
 * Hook compositor para gerenciar detalhes de uma etapa
 *
 * @param etapaId - ID da etapa a ser gerenciada
 * @param comLoading - Como bloquear a tela durante as ações
 * @returns Interface completa para gerenciar detalhes da etapa
 */
export const useDetalhesEtapa = (
  etapaId?: string,
  comLoading?: ComLoading
): UseDetalhesEtapaReturn => {
  // ============================================
  // DADOS DA ETAPA
  // ============================================
  const {
    etapa,
    loading,
    error,
    isReiDaPraia,
    isSuperX,
    isTeams,
    progresso,
    todasPartidasFinalizadas,
    recarregar,
  } = useEtapaData(etapaId);

  // ============================================
  // ESTADO DA UI
  // ============================================
  const {
    abaAtiva,
    modalInscricaoAberto,
    modalConfirmacaoAberto,
    setAbaAtiva,
    setModalInscricaoAberto,
    setModalConfirmacaoAberto,
  } = useEtapaUI();

  // ============================================
  // AÇÕES DE INSCRIÇÃO
  // ============================================
  const {
    handleAbrirInscricoes,
    handleEncerrarInscricoes,
    handleFinalizarEtapa,
    handleCancelarInscricao,
    handleCancelarMultiplosInscricoes,
  } = useEtapaInscricoes({
    etapa,
    onSuccess: recarregar,
    comLoading,
  });

  // ============================================
  // AÇÕES DE CHAVES
  // ============================================
  const onSuccessChaves = useCallback(
    async (aba?: AbaEtapa) => {
      await recarregar();
      if (aba) setAbaAtiva(aba);
    },
    [recarregar, setAbaAtiva]
  );

  const {
    handleGerarChaves,
    handleGerarChavesManual,
    handleGerarDuplasManual,
    handleApagarChaves,
    isFormacaoManual,
    isFormacaoManualDupla,
  } = useEtapaChaves({
    etapa,
    onSuccess: onSuccessChaves,
    comLoading,
  });

  // ============================================
  // RETORNO COMPLETO
  // ============================================
  return {
    // Estado de dados
    etapa,
    loading,
    error,

    // Flags derivadas
    isReiDaPraia,
    isSuperX,
    isTeams,
    progresso,
    todasPartidasFinalizadas,

    // Estado de UI
    abaAtiva,
    modalInscricaoAberto,
    modalConfirmacaoAberto,

    // Actions - Dados
    carregarEtapa: recarregar,

    // Actions - Inscrições
    handleAbrirInscricoes,
    handleEncerrarInscricoes,
    handleFinalizarEtapa,
    handleCancelarInscricao,
    handleCancelarMultiplosInscricoes,

    // Actions - Chaves
    handleGerarChaves,
    handleGerarChavesManual,
    handleGerarDuplasManual,
    handleApagarChaves,
    isFormacaoManual,
    isFormacaoManualDupla,

    // UI Handlers
    setAbaAtiva,
    setModalInscricaoAberto,
    setModalConfirmacaoAberto,
  };
};

export default useDetalhesEtapa;
