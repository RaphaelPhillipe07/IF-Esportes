import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, ClipboardCheck } from 'lucide-react'
import { useModalidades } from '@/data/catalogo'
import { ApiError, apiHabilitada, presencasApi, type ChamadaApi, type DiaSemana } from '@/lib/api'
import { cn } from '@/lib/cn'
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, Select, TableWrap, Td, Th } from '@/components/ui'

const DIAS: DiaSemana[] = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB']
const hojeLocal = () => {
  const agora = new Date()
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}-${String(agora.getDate()).padStart(2, '0')}`
}

/** Última data (hoje ou antes) em que a turma teve aula. */
function ultimoEncontro(dias: DiaSemana[]) {
  const data = new Date()
  for (let i = 0; i < 7; i++) {
    if (dias.includes(DIAS[data.getDay()])) break
    data.setDate(data.getDate() - 1)
  }
  return `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`
}

/**
 * Chamada da coordenação (RF-11.2). Marca presença/falta por encontro; ao
 * salvar, a API aplica o RN-07 (alerta < 75%, desligamento e promoção da fila).
 */
export function Chamada() {
  const { modalidades } = useModalidades()
  const turmas = useMemo(
    () =>
      modalidades.flatMap((modalidade) =>
        modalidade.turmas
          .filter((turma) => turma.apiId && turma.agenda)
          .map((turma) => ({ ...turma, rotulo: `${modalidade.nome} · ${turma.nome} (${turma.dias}, ${turma.horario})` })),
      ),
    [modalidades],
  )
  const [turmaId, setTurmaId] = useState('')
  const [data, setData] = useState('')
  const [chamada, setChamada] = useState<ChamadaApi | null>(null)
  const [marcacoes, setMarcacoes] = useState<Record<string, 'PRESENTE' | 'FALTA'>>({})
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger' | 'warning'; texto: string; detalhe?: string } | null>(null)
  const [salvando, setSalvando] = useState(false)

  // Seleciona a primeira turma e o último encontro dela.
  useEffect(() => {
    if (!turmaId && turmas[0]?.apiId) {
      setTurmaId(turmas[0].apiId)
      setData(ultimoEncontro(turmas[0].agenda!.dias))
    }
  }, [turmas, turmaId])

  useEffect(() => {
    if (!turmaId || !data) return
    setChamada(null)
    presencasApi
      .chamada(turmaId, data)
      .then(({ chamada: resposta }) => {
        setChamada(resposta)
        setMarcacoes(
          Object.fromEntries(
            resposta.alunos.map((aluno) => [aluno.usuarioId, aluno.status === 'FALTA' ? 'FALTA' : 'PRESENTE'] as const),
          ),
        )
      })
      .catch((falha) => setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Erro ao carregar a chamada.' }))
  }, [turmaId, data])

  if (!apiHabilitada) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="Chamada disponível no modo integrado"
        description="Esta tela registra presenças reais na API. Rode o app com VITE_API_URL para usá-la."
      />
    )
  }

  function trocarTurma(id: string) {
    const turma = turmas.find((item) => item.apiId === id)
    setTurmaId(id)
    setMensagem(null)
    if (turma?.agenda) setData(ultimoEncontro(turma.agenda.dias))
  }

  async function salvar() {
    if (!chamada) return
    setSalvando(true)
    setMensagem(null)
    try {
      const registros = Object.entries(marcacoes).map(([usuarioId, status]) => ({ usuarioId, status }))
      const { resultado } = await presencasApi.registrarChamada(turmaId, data, registros)
      const partes = [
        resultado.alertas.length ? `Alerta de frequência: ${resultado.alertas.join(', ')}.` : '',
        resultado.desligados.length ? `Desligados por frequência (RN-07): ${resultado.desligados.join(', ')}.` : '',
        resultado.promovidosDaFila ? `${resultado.promovidosDaFila} aluno(s) promovido(s) da fila de espera.` : '',
      ].filter(Boolean)
      setMensagem({
        tom: resultado.desligados.length ? 'warning' : 'success',
        texto: `Chamada salva: ${resultado.presentes} ${resultado.presentes === 1 ? 'presente' : 'presentes'} e ${resultado.faltas} ${resultado.faltas === 1 ? 'falta' : 'faltas'}.`,
        detalhe: partes.join(' '),
      })
      const { chamada: atualizada } = await presencasApi.chamada(turmaId, data)
      setChamada(atualizada)
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível salvar a chamada.' })
    } finally {
      setSalvando(false)
    }
  }

  const presentes = Object.values(marcacoes).filter((status) => status === 'PRESENTE').length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Coordenação"
        title="Chamada"
        description="Registre presença e falta por encontro. Ao salvar, o sistema recalcula a frequência e aplica a regra dos 75% (RN-07)."
      />

      <Card className="grid gap-4 p-5 md:grid-cols-[1fr_200px]">
        <Select label="Turma" value={turmaId} onChange={(event) => trocarTurma(event.target.value)}>
          {turmas.map((turma) => (
            <option key={turma.apiId} value={turma.apiId}>
              {turma.rotulo}
            </option>
          ))}
        </Select>
        <Input label="Data do encontro" type="date" value={data} max={hojeLocal()} onChange={(event) => setData(event.target.value)} />
      </Card>

      {mensagem ? (
        <Alert
          tone={mensagem.tom}
          icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle}
          title={mensagem.texto}
        >
          {mensagem.detalhe || undefined}
        </Alert>
      ) : null}

      {chamada ? (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-5">
            <div>
              <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">
                {chamada.turma.modalidade} · {chamada.turma.nome}
              </h2>
              <p className="text-[11px] text-ink-400">
                {chamada.data.split('-').reverse().join('/')} · {chamada.turma.horarioTexto}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={chamada.registrada ? 'green' : 'amber'}>{chamada.registrada ? 'Chamada registrada' : 'Chamada pendente'}</Badge>
              <Badge tone="outline">
                {presentes}/{chamada.alunos.length} presentes
              </Badge>
            </div>
          </div>

          {chamada.alunos.length ? (
            <TableWrap className="rounded-none border-0">
              <thead>
                <tr>
                  <Th>Aluno</Th>
                  <Th>Frequência</Th>
                  <Th>Check-in</Th>
                  <Th className="text-right">Presença</Th>
                </tr>
              </thead>
              <tbody>
                {chamada.alunos.map((aluno) => {
                  const marcado = marcacoes[aluno.usuarioId]
                  const justificada = aluno.status === 'JUSTIFICADA'
                  return (
                    <tr key={aluno.usuarioId}>
                      <Td>
                        <p className="font-medium text-ink-900">{aluno.nome}</p>
                        <p className="text-[10px] text-ink-400">{aluno.matricula}</p>
                      </Td>
                      <Td>
                        <span className={cn('tabular', aluno.frequencia.abaixoDoMinimo ? 'font-semibold text-amber-700' : 'text-ink-600')}>
                          {aluno.frequencia.percentual === null ? '—' : `${aluno.frequencia.percentual}%`}
                        </span>
                        {aluno.alertaFrequencia ? <Badge tone="amber" className="ml-2">Alertado</Badge> : null}
                      </Td>
                      <Td className="text-[11px] text-ink-500">{aluno.origem === 'CHECKIN' ? 'Fez check-in' : '—'}</Td>
                      <Td className="text-right">
                        {justificada ? (
                          <Badge tone="blue" className="mr-2">Justificada pelo aluno</Badge>
                        ) : null}
                        <div className="inline-flex rounded-lg bg-ink-100 p-0.5" role="group" aria-label={`Presença de ${aluno.nome}`}>
                          {(['PRESENTE', 'FALTA'] as const).map((opcao) => (
                            <button
                              key={opcao}
                              type="button"
                              aria-pressed={marcado === opcao}
                              onClick={() => setMarcacoes((atual) => ({ ...atual, [aluno.usuarioId]: opcao }))}
                              className={cn(
                                'h-8 rounded-md px-3 text-[11px] font-semibold transition-colors',
                                marcado === opcao
                                  ? opcao === 'PRESENTE'
                                    ? 'bg-white text-brand-800 shadow-sm'
                                    : 'bg-white text-danger shadow-sm'
                                  : 'text-ink-500 hover:text-ink-800',
                              )}
                            >
                              {opcao === 'PRESENTE' ? 'Presente' : 'Falta'}
                            </button>
                          ))}
                        </div>
                      </Td>
                    </tr>
                  )
                })}
              </tbody>
            </TableWrap>
          ) : (
            <p className="p-5 text-[12px] text-ink-400">Nenhum aluno com inscrição homologada nesta turma.</p>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-ink-100 p-5">
            <p className="text-[11px] text-ink-400">Faltas justificadas pelo aluno não são sobrescritas pela chamada.</p>
            <Button size="md" icon={ClipboardCheck} onClick={salvar} disabled={salvando || !chamada.alunos.length}>
              {salvando ? 'Salvando…' : 'Salvar chamada'}
            </Button>
          </div>
        </Card>
      ) : !mensagem ? (
        <Card className="p-8 text-center text-[13px] text-ink-400">Carregando chamada…</Card>
      ) : null}
    </div>
  )
}
