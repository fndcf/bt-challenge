/**
 * Tab para formação manual de duplas no formato DUPLA FIXA
 *
 * O organizador monta as duplas e pode marcar cabeças de chave: uma por
 * grupo, na ordem em que marcou (a 1ª vai para o Grupo A, a 2ª para o B...).
 */

import React, { useMemo, useState } from "react";
import {
  CartaoFormacao,
  GradeFormacao,
  JogadoresDisponiveis,
} from "@/components/etapas/FormacaoManual";
import { AcoesChaves } from "@/components/torneio";
import { Alert, Badge, Button } from "@/components/ui";
import { FormacaoDuplaManual, FormatoEtapa, Inscricao } from "@/types/etapa";
import { Cartao } from "@/components/layout/Pagina";
import { distribuirEmGrupos } from "@/utils/etapa";
import { getMensagemErro } from "@/utils/erro";

interface DuplasManuaisTabProps {
  inscricoes: Inscricao[];
  isMisto?: boolean;
  /** Grupo único: todas as duplas jogam juntas, sem cabeça de chave */
  grupoUnico?: boolean;
  /**
   * Inscrições abertas: a lista (e a quantidade de duplas) ainda pode mudar
   * e o backend só gera chaves com elas encerradas. Nada pode ser montado.
   */
  inscricoesAbertas?: boolean;
  onConfirm: (formacoes: FormacaoDuplaManual[]) => Promise<void>;
}

const JOGADORES_POR_DUPLA = 2;

export const DuplasManuaisTab: React.FC<DuplasManuaisTabProps> = ({
  inscricoes,
  isMisto = false,
  grupoUnico = false,
  inscricoesAbertas = false,
  onConfirm,
}) => {
  const confirmadas = useMemo(
    () => inscricoes.filter((i) => i.status === "confirmada"),
    [inscricoes]
  );
  const porJogador = useMemo(
    () => new Map(confirmadas.map((i) => [i.jogadorId, i])),
    [confirmadas]
  );
  const numDuplas = Math.floor(confirmadas.length / JOGADORES_POR_DUPLA);

  // Uma cabeça por grupo (mesma conta de grupos do backend)
  const maxCabecas = grupoUnico ? 0 : distribuirEmGrupos(numDuplas).length;

  // Cada dupla é a lista de ids dos seus jogadores
  const duplasVazias = (): string[][] =>
    Array.from({ length: numDuplas }, () => []);
  const [duplas, setDuplas] = useState<string[][]>(duplasVazias);
  // Índices das duplas cabeça de chave, na ordem em que foram marcadas
  const [cabecas, setCabecas] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const alocados = new Set(duplas.flat());
  const disponiveis = confirmadas.filter((i) => !alocados.has(i.jogadorId));
  const primeiraIncompleta = duplas.findIndex(
    (dupla) => dupla.length < JOGADORES_POR_DUPLA
  );
  const todasCompletas = primeiraIncompleta === -1;

  const alterarDupla = (
    indice: number,
    alterar: (dupla: string[]) => string[]
  ) => setDuplas((prev) => prev.map((d, i) => (i === indice ? alterar(d) : d)));

  const adicionarJogador = (jogadorId: string) => {
    alterarDupla(primeiraIncompleta, (dupla) => [...dupla, jogadorId]);
    setError(null);
  };

  const removerJogador = (indice: number, jogadorId: string) => {
    alterarDupla(indice, (atual) => atual.filter((id) => id !== jogadorId));
    // Dupla incompleta deixa de ser cabeça
    setCabecas((prev) => prev.filter((i) => i !== indice));
  };

  const alternarCabeca = (indice: number) =>
    setCabecas((prev) =>
      prev.includes(indice) ? prev.filter((i) => i !== indice) : [...prev, indice]
    );

  const limparTudo = () => {
    setDuplas(duplasVazias());
    setCabecas([]);
    setError(null);
  };

  const handleConfirm = async () => {
    if (isMisto) {
      const invalida = duplas.findIndex(
        ([id1, id2]) =>
          porJogador.get(id1)?.jogadorGenero ===
          porJogador.get(id2)?.jogadorGenero
      );
      if (invalida !== -1) {
        setError(
          `Dupla ${
            invalida + 1
          }: etapa mista requer 1 masculino + 1 feminino por dupla`
        );
        return;
      }
    }

    setError(null);
    setLoading(true);

    try {
      await onConfirm(
        duplas.map(([jogador1Id, jogador2Id], indice) => {
          const ordem = cabecas.indexOf(indice);
          return ordem === -1
            ? { jogador1Id, jogador2Id }
            : { jogador1Id, jogador2Id, cabecaDeChave: ordem + 1 };
        })
      );
    } catch (err) {
      setError(getMensagemErro(err, "Erro ao formar duplas"));
    } finally {
      setLoading(false);
    }
  };

  const rodapeCabeca = (indice: number) => {
    if (maxCabecas === 0) return undefined;
    const completa = duplas[indice].length === JOGADORES_POR_DUPLA;
    const marcada = cabecas.includes(indice);
    const noLimite = cabecas.length >= maxCabecas;

    return (
      <Button
        size="sm"
        variant={marcada ? "secondary" : "outline"}
        fullWidth
        aria-pressed={marcada}
        disabled={inscricoesAbertas || !completa || (!marcada && noLimite)}
        onClick={() => alternarCabeca(indice)}
      >
        {marcada ? "Tirar cabeça de chave" : "Marcar como cabeça de chave"}
      </Button>
    );
  };

  return (
    <Cartao>
      {inscricoesAbertas ? (
        <Alert variant="warning" title="Inscrições abertas">
          Encerre as inscrições para montar as duplas. Até lá a lista de
          inscritos, e a quantidade de duplas, ainda pode mudar.
        </Alert>
      ) : (
        <Alert title={`Formação Manual - ${numDuplas} duplas de 2 jogadores`}>
          Clique nos jogadores disponíveis para adicioná-los a uma dupla.
          {isMisto && " Cada dupla deve ter 1 jogador masculino e 1 feminino."}
          {maxCabecas > 0 &&
            ` Cabeças de chave: até ${maxCabecas}, uma por grupo (a 1ª marcada vai para o Grupo A, a 2ª para o B...). ${cabecas.length} / ${maxCabecas} marcada(s).`}
        </Alert>
      )}

      {error && (
        <div role="alert">
          <Alert variant="error">{error}</Alert>
        </div>
      )}

      <GradeFormacao>
        {duplas.map((dupla, indice) => {
          const ordem = cabecas.indexOf(indice);
          return (
            <CartaoFormacao
              key={indice}
              formato={FormatoEtapa.DUPLA_FIXA}
              titulo={
                <span>
                  {`Dupla ${indice + 1}`}
                  {ordem !== -1 && (
                    <>
                      {" "}
                      <Badge tom="aviso">{`Cabeça ${ordem + 1}`}</Badge>
                    </>
                  )}
                </span>
              }
              jogadores={dupla.map((id) => porJogador.get(id))}
              tamanho={JOGADORES_POR_DUPLA}
              isMisto={isMisto}
              onRemover={(jogadorId) => removerJogador(indice, jogadorId)}
              rodape={rodapeCabeca(indice)}
            />
          );
        })}
      </GradeFormacao>

      <JogadoresDisponiveis
        jogadores={disponiveis}
        isMisto={isMisto}
        onEscolher={adicionarJogador}
        desabilitado={todasCompletas || inscricoesAbertas}
      />

      <AcoesChaves>
        <Button
          variant="secondary"
          onClick={limparTudo}
          disabled={loading || inscricoesAbertas}
        >
          Limpar Tudo
        </Button>
        <Button
          onClick={handleConfirm}
          disabled={!todasCompletas || loading || inscricoesAbertas}
          loading={loading}
        >
          {loading ? "Gerando..." : "Confirmar Duplas e Gerar Chaves"}
        </Button>
      </AcoesChaves>
    </Cartao>
  );
};

export default DuplasManuaisTab;
