/**
 * Responsabilidade única: Renderizar seção de ações administrativas
 */

import React from "react";
import { Download } from "lucide-react";
import styled from "styled-components";
import { Alert, Button } from "@/components/ui";
import { theme } from "@/styles/theme";
import { Etapa, Inscricao, StatusEtapa } from "@/types/etapa";
import { Cartao, CartaoTitulo } from "@/components/layout/Pagina";
import { motivoParaNaoEncerrar } from "@/utils/encerrarInscricoes";

interface ActionsSectionProps {
  etapa: Etapa;
  /** Para conferir homens e mulheres na etapa mista antes de encerrar */
  inscricoes?: Inscricao[];
  isReiDaPraia: boolean;
  isSuperX?: boolean;
  isTeams?: boolean;
  onAbrirInscricoes: () => Promise<void>;
  onEncerrarInscricoes: () => Promise<void>;
  onGerarChaves: () => Promise<void>;
  onApagarChaves: () => void;
  onVerChaves: () => void;
  onSubstituirJogador?: () => void;
  onExportarSumula?: () => void;
  exportandoSumula?: boolean;
  /** Texto do botão de gerar (ex.: "Montar Duplas" na formação manual) */
  textoGerar?: string;
}

const Acoes = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: ${theme.spacing[3]};

  @media (max-width: ${theme.breakpoints.sm}) {
    > button {
      flex: 1 1 100%;
    }
  }
`;

export const ActionsSection: React.FC<ActionsSectionProps> = ({
  etapa,
  inscricoes,
  isTeams = false,
  onAbrirInscricoes,
  onEncerrarInscricoes,
  onGerarChaves,
  onApagarChaves,
  onVerChaves,
  onSubstituirJogador,
  onExportarSumula,
  exportandoSumula = false,
  textoGerar,
}) => {
  const { totalInscritos, maxJogadores, chavesGeradas } = etapa;
  const inscricoesAbertas = etapa.status === StatusEtapa.INSCRICOES_ABERTAS;
  const podeGerar =
    etapa.status === StatusEtapa.INSCRICOES_ENCERRADAS && !chavesGeradas;

  // Mesmas contas da geração: se fecha, as chaves saem
  const motivoNaoEncerrar = inscricoesAbertas
    ? motivoParaNaoEncerrar(etapa, inscricoes)
    : null;
  const encerraComMenos =
    inscricoesAbertas && !motivoNaoEncerrar && totalInscritos < maxJogadores;

  const inscritosCompletos = totalInscritos === maxJogadores;
  const faltam = (maxJogadores || 0) - totalInscritos;
  const mensagemIncompleto = `Faltam ${faltam} jogador${
    faltam !== 1 ? "es" : ""
  } (${totalInscritos}/${maxJogadores})`;

  const alvo = isTeams ? "Equipes" : "Chaves";

  return (
    <Cartao>
      <CartaoTitulo>Ações Administrativas</CartaoTitulo>

      <Acoes>
        {inscricoesAbertas && (
          <Button
            onClick={onEncerrarInscricoes}
            disabled={!!motivoNaoEncerrar}
            title={motivoNaoEncerrar ?? undefined}
          >
            Encerrar Inscrições
          </Button>
        )}

        {podeGerar && (
          <>
            <Button
              onClick={onGerarChaves}
              disabled={!inscritosCompletos}
              title={inscritosCompletos ? undefined : mensagemIncompleto}
            >
              {textoGerar ?? `Gerar ${alvo}`}
            </Button>
            <Button variant="outline" onClick={onAbrirInscricoes}>
              Reabrir Inscrições
            </Button>
          </>
        )}

        {chavesGeradas && (
          <>
            <Button onClick={onVerChaves}>{`Ver ${alvo}`}</Button>
            {onSubstituirJogador && (
              <Button variant="outline" onClick={onSubstituirJogador}>
                Substituir Jogador
              </Button>
            )}
            {onExportarSumula && (
              <Button
                variant="outline"
                icon={<Download size={16} />}
                onClick={onExportarSumula}
                disabled={exportandoSumula}
              >
                {exportandoSumula ? "Exportando..." : "Exportar Súmula"}
              </Button>
            )}
            <Button variant="danger" onClick={onApagarChaves}>
              {`Apagar ${alvo}`}
            </Button>
          </>
        )}
      </Acoes>

      {motivoNaoEncerrar && (
        <Alert title="Ainda não dá para encerrar as inscrições">
          {motivoNaoEncerrar}
        </Alert>
      )}

      {encerraComMenos && (
        <Alert title="Vagas não preenchidas">
          {`A etapa está configurada para ${maxJogadores} jogadores e tem ${totalInscritos} inscritos. Se encerrar agora, ela passa a ter ${totalInscritos} jogadores.`}
        </Alert>
      )}

      {podeGerar && !inscritosCompletos && (
        <Alert variant="warning" title="Inscrições incompletas">
          {mensagemIncompleto}
        </Alert>
      )}

      {totalInscritos > 0 && !chavesGeradas && (
        <Alert variant="warning" title="Atenção">
          {`Para excluir esta etapa, você precisa cancelar todas as ${totalInscritos} inscrição(ões) primeiro.`}
        </Alert>
      )}

      {chavesGeradas && (
        <Alert title="Bloqueado">
          Não é possível excluir etapa após geração de chaves.
        </Alert>
      )}
    </Cartao>
  );
};

export default ActionsSection;
