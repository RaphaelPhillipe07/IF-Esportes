import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, ClipboardCheck, Clock, Flame, MapPin, Users } from 'lucide-react'
import { ApiError, presencasApi, type StatusPresencaApi, type TurmaPresencaApi } from '@/lib/api'
import { cn } from '@/lib/cn'
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Progress, TableWrap, Td, Th } from '@/components/ui'

const statusInfo: Record<StatusPresencaApi, { label: string; tone: 'green' | 'red' | 'blue' }> = {
  PRESENTE: { label: 'Presente', tone: 'green' },
  FALTA: { label: 'Falta', tone: 'red' },
  JUSTIFICADA: { label: 'Justificada', tone: 'blue' },
}

const DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SAB'] as const
const NOMES_DIA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

/** Turma em destaque: a que tem check-in aberto agora; senão, a do próximo treino. */
function emDestaque(turmas: TurmaPresencaApi[]) {
  const aberta = turmas.find((item) => item.checkin.janela === 'aberta' && !item.checkin.feito)
  if (aberta) return { item: aberta, quando: 'agora' }

  const agora = new Date()
  const horaAtual = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`
  let melhor: { item: TurmaPresencaApi; emDias: number; dia: number } | null = null
  for (const item of turmas) {
    for (const dia of item.turma.dias) {
      const indice = DIAS.indexOf(dia)
      let emDias = (indice - agora.getDay() + 7) % 7
      if (emDias === 0 && item.turma.horaInicio <= horaAtual) emDias = 7
      if (!melhor || emDias < melhor.emDias || (emDias === melhor.emDias && item.turma.horaInicio < melhor.item.turma.horaInicio)) {
        melhor = { item, emDias, dia: indice }
      }
    }
  }
  if (!melhor) return null
  return { item: melhor.item, quando: melhor.emDias === 0 ? 'hoje' : melhor.emDias === 1 ? 'amanhã' : NOMES_DIA[melhor.dia] }
}

const formatarData = (data: string) => data.split('-').reverse().slice(0, 2).join('/')

/** Presença no modo integrado: check-in, histórico, justificativa e frequência reais (RF-11, RN-07). */
export function PresencaIntegrada() {
  const [dados, setDados] = useState<Awaited<ReturnType<typeof presencasApi.minhas>> | null>(null)
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)
  const [processando, setProcessando] = useState(false)

  const carregar = useCallback(async () => {
    try {
      setDados(await presencasApi.minhas())
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível carregar sua presença.' })
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setProcessando(true)
    setMensagem(null)
    try {
      await acao()
      setMensagem({ tom: 'success', texto: sucesso })
      await carregar()
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível concluir a ação.' })
    } finally {
      setProcessando(false)
    }
  }

  function justificar(id: string) {
    const motivo = window.prompt('Qual foi o motivo da falta? (ex.: consulta médica)')
    if (!motivo) return
    const anexo = window.prompt('Link do comprovante/atestado (opcional — deixe em branco se não tiver):') || undefined
    void executar(() => presencasApi.justificar(id, motivo, anexo), 'Falta justificada. Ela não conta mais para a frequência.')
  }

  const turmas = dados?.turmas ?? []
  const destaque = emDestaque(turmas)
  const historico = turmas
    .flatMap((item) => item.registros.map((registro) => ({ ...registro, turma: `${item.modalidade.nome} · ${item.turma.nome}` })))
    .sort((a, b) => b.data.localeCompare(a.data))
  const media = dados?.media ?? null
  const minimo = dados?.frequenciaMinima ?? 75
  const dentroDoMinimo = media === null || media >= minimo

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Presença e faltas"
        title="Sua frequência nos treinos"
        description="Confirme presença no treino do dia, acompanhe o histórico de chamadas e mantenha a frequência acima de 75% para não perder a vaga."
      />

      {mensagem ? (
        <Alert tone={mensagem.tom} icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle} title={mensagem.texto} />
      ) : null}

      {!dados ? (
        <Card className="p-8 text-center text-[13px] text-ink-400">Carregando…</Card>
      ) : !turmas.length ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nenhuma turma homologada"
          description="A presença aparece aqui depois que a coordenação homologa sua inscrição."
          action={<Link to="/app/inscricoes" className="text-[12px] font-semibold text-brand-700">Ver minhas inscrições →</Link>}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          <div className="space-y-6">
            {destaque ? (
              <Card className="relative overflow-hidden">
                <div className="relative bg-brand-950 p-6 text-white">
                  <div className="bg-dots absolute inset-0 opacity-25" />
                  <div className="relative">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Badge tone="lime" dot>
                        {destaque.quando === 'agora' ? 'Check-in aberto' : `Próximo treino · ${destaque.quando}`}
                      </Badge>
                      <span className="text-[11px] text-white/45">Check-in a partir de 30 min antes do início</span>
                    </div>
                    <h2 className="mt-3 font-display text-2xl font-bold tracking-tight">
                      {destaque.item.modalidade.nome} · {destaque.item.turma.nome}
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-white/65">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5 text-lime-300" aria-hidden /> {destaque.item.turma.diasTexto} · {destaque.item.turma.horarioTexto}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-lime-300" aria-hidden /> {destaque.item.turma.local}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-lime-300" aria-hidden /> {destaque.item.modalidade.instrutor}
                      </span>
                    </div>
                    <div className="mt-5">
                      {destaque.item.checkin.feito ? (
                        <div className="inline-flex items-center gap-2 rounded-xl bg-lime-400/15 px-4 py-2.5 text-[13px] font-semibold text-lime-200 ring-1 ring-inset ring-lime-300/30">
                          <CheckCircle2 className="h-4 w-4" aria-hidden /> Presença de hoje registrada
                        </div>
                      ) : (
                        <Button
                          variant="lime"
                          size="md"
                          icon={ClipboardCheck}
                          disabled={processando || destaque.item.checkin.janela !== 'aberta'}
                          onClick={() => executar(() => presencasApi.checkin(destaque.item.turmaId), 'Presença confirmada!')}
                        >
                          {destaque.item.checkin.janela === 'aberta' ? 'Confirmar presença' : 'Check-in ainda não liberado'}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 px-5 py-3 text-[11px] text-ink-400">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden />
                  O check-in entra na chamada do encontro; a coordenação confirma ou corrige depois.
                </div>
              </Card>
            ) : null}

            <div>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="eyebrow">Histórico</p>
                  <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Últimas chamadas</h2>
                </div>
                <Badge tone="outline">{historico.length} registros</Badge>
              </div>
              <TableWrap className="mt-3">
                <thead>
                  <tr>
                    <Th>Treino</Th>
                    <Th>Data</Th>
                    <Th>Registrado por</Th>
                    <Th>Status</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {historico.slice(0, 20).map((registro) => (
                    <tr key={registro.id}>
                      <Td className="font-medium text-ink-900">{registro.turma}</Td>
                      <Td className="tabular">
                        {formatarData(registro.data)} · {registro.horaInicio.replace(':', 'h')}
                      </Td>
                      <Td className="text-ink-500">
                        {registro.origem === 'CHECKIN' ? 'Check-in do aluno' : (registro.registradaPor ?? 'Coordenação')}
                      </Td>
                      <Td>
                        <Badge tone={statusInfo[registro.status].tone}>{statusInfo[registro.status].label}</Badge>
                        {registro.justificativa ? (
                          <p className="mt-1 max-w-[220px] truncate text-[10px] text-ink-400" title={registro.justificativa}>
                            {registro.justificativa}
                          </p>
                        ) : null}
                      </Td>
                      <Td className="text-right">
                        {registro.status === 'FALTA' ? (
                          <button
                            type="button"
                            onClick={() => justificar(registro.id)}
                            disabled={processando}
                            className="text-[11px] font-semibold text-brand-700 hover:text-brand-900 disabled:opacity-50"
                          >
                            Justificar
                          </button>
                        ) : null}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </div>
          </div>

          <aside className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[15px] font-bold text-ink-950">Frequência do semestre</h2>
                <Flame className="h-4 w-4 text-lime-500" aria-hidden />
              </div>
              <div className="mt-4 flex items-end justify-between">
                <p className="font-display text-4xl font-bold text-ink-950 tabular">{media === null ? '—' : `${media}%`}</p>
                <Badge tone={dentroDoMinimo ? 'green' : 'amber'}>{dentroDoMinimo ? 'Dentro do mínimo' : 'Abaixo do mínimo'}</Badge>
              </div>
              <Progress value={media ?? 0} tone={dentroDoMinimo ? 'brand' : 'amber'} className="mt-3" />
              <p className="mt-3 text-[11px] text-ink-400">Média das turmas ativas. Faltas justificadas não entram na conta.</p>

              <div className="mt-4 space-y-3 border-t border-ink-100 pt-4">
                {turmas.map((item) => (
                  <div key={item.turmaId}>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-ink-700">{item.modalidade.nome}</span>
                      <span className={cn('tabular', item.frequencia.abaixoDoMinimo ? 'font-semibold text-amber-700' : 'text-ink-500')}>
                        {item.frequencia.percentual === null ? '—' : `${item.frequencia.percentual}%`}
                      </span>
                    </div>
                    <Progress
                      value={item.frequencia.percentual ?? 0}
                      tone={item.frequencia.abaixoDoMinimo ? 'amber' : 'brand'}
                      size="sm"
                      className="mt-1"
                    />
                    {item.alertaFrequencia ? (
                      <p className="mt-1 text-[10px] font-medium text-amber-700">
                        Alerta: se continuar abaixo de {minimo}% na próxima chamada, a vaga será liberada.
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>

            <Alert tone="warning" title={`Mínimo de ${minimo}% de frequência`}>
              Abaixo de {minimo}% (a partir de {dados.minimoDeRegistros} chamadas), o sistema alerta você. Mantendo-se, a
              vaga é liberada para a próxima pessoa da fila de espera.
            </Alert>

            <div className="rounded-2xl border border-dashed border-ink-200 bg-white/60 p-4">
              <p className="text-[11px] font-semibold text-ink-700">Faltou por um motivo justo?</p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-400">
                Clique em “Justificar” na falta e informe o motivo (e o link do atestado, se tiver). Falta justificada não
                conta para o desligamento.
              </p>
            </div>
          </aside>
        </div>
      )}
    </div>
  )
}
