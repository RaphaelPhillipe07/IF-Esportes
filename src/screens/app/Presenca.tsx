import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ClipboardCheck, Clock, Flame, MapPin, Users } from 'lucide-react'
import { atleta, presencas } from '@/data/mock'
import type { Presenca as PresencaMock } from '@/data/types'
import { apiHabilitada } from '@/lib/api'
import { Alert, Badge, Button, Card, PageHeader, Progress, TableWrap, Td, Th } from '@/components/ui'
import { PresencaIntegrada } from './PresencaIntegrada'

const statusInfo: Record<PresencaMock['status'], { label: string; tone: 'green' | 'red' | 'blue' }> = {
  presente: { label: 'Presente', tone: 'green' },
  falta: { label: 'Falta', tone: 'red' },
  justificada: { label: 'Justificada', tone: 'blue' },
}

export function Presenca() {
  return apiHabilitada ? <PresencaIntegrada /> : <PresencaPrototipo />
}

/** Versão do protótipo (GitHub Pages), com os dados de src/data/mock.ts. */
function PresencaPrototipo() {
  const [checkinFeito, setCheckinFeito] = useState(false)
  const { proximoTreino } = atleta
  const dentroDoMinimo = atleta.frequencia >= 75

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Presença e faltas"
        title="Sua frequência nos treinos"
        description="Confirme presença no treino do dia, acompanhe o histórico de chamadas e mantenha a frequência acima de 75% para não perder a vaga."
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="relative overflow-hidden">
            <div className="relative bg-brand-950 p-6 text-white">
              <div className="bg-dots absolute inset-0 opacity-25" />
              <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-lime-400/20 blur-2xl" />
              <div className="relative">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Badge tone="lime" dot>
                    Próximo treino · {proximoTreino.data.toLowerCase()}
                  </Badge>
                  <span className="text-[11px] text-white/45">Check-in liberado às 17h30</span>
                </div>
                <h2 className="mt-3 font-display text-2xl font-bold tracking-tight">
                  {proximoTreino.modalidade} · {proximoTreino.turma}
                </h2>
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-white/65">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-lime-300" aria-hidden /> {proximoTreino.horario}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-lime-300" aria-hidden /> {proximoTreino.local}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-lime-300" aria-hidden /> {proximoTreino.instrutor}
                  </span>
                </div>
                <div className="mt-5">
                  {checkinFeito ? (
                    <div className="inline-flex items-center gap-2 rounded-xl bg-lime-400/15 px-4 py-2.5 text-[13px] font-semibold text-lime-200 ring-1 ring-inset ring-lime-300/30">
                      <CheckCircle2 className="h-4 w-4" aria-hidden /> Presença confirmada
                    </div>
                  ) : (
                    <Button variant="lime" size="md" icon={ClipboardCheck} onClick={() => setCheckinFeito(true)}>
                      Confirmar presença
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 px-5 py-3 text-[11px] text-ink-400">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-600" aria-hidden />
              A confirmação registra sua presença na chamada do professor, sem planilhas externas.
            </div>
          </Card>

          <div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Histórico</p>
                <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Últimas chamadas</h2>
              </div>
              <Badge tone="outline">5 registros</Badge>
            </div>
            <TableWrap className="mt-3">
              <thead>
                <tr>
                  <Th>Treino</Th>
                  <Th>Data</Th>
                  <Th>Registrado por</Th>
                  <Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {presencas.map((presenca) => (
                  <tr key={presenca.id}>
                    <Td className="font-medium text-ink-900">{presenca.modalidade}</Td>
                    <Td className="tabular">{presenca.data}</Td>
                    <Td className="text-ink-500">{presenca.registradoPor}</Td>
                    <Td>
                      <Badge tone={statusInfo[presenca.status].tone}>{statusInfo[presenca.status].label}</Badge>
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
              <p className="font-display text-4xl font-bold text-ink-950 tabular">{atleta.frequencia}%</p>
              <Badge tone={dentroDoMinimo ? 'green' : 'amber'}>{dentroDoMinimo ? 'Dentro do mínimo' : 'Abaixo do mínimo'}</Badge>
            </div>
            <Progress value={atleta.frequencia} tone={dentroDoMinimo ? 'brand' : 'amber'} className="mt-3" />
            <p className="mt-3 text-[11px] text-ink-400">Média das modalidades ativas em 2026.2.</p>
          </Card>

          <Alert tone="warning" title="Mínimo de 75% de frequência">
            Abaixo de 75%, o sistema alerta você. Mantendo-se, a vaga é liberada para a próxima pessoa da fila de
            espera.
          </Alert>

          <div className="rounded-2xl border border-dashed border-ink-200 bg-white/60 p-4">
            <p className="text-[11px] font-semibold text-ink-700">Desligamento e fila</p>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-400">
              Ao liberar uma vaga por desligamento, a primeira pessoa da fila é promovida e notificada.
            </p>
            <Link to="/app/inscricoes" className="mt-2 inline-block text-[11px] font-semibold text-brand-700 hover:text-brand-900">
              Ver minhas inscrições →
            </Link>
          </div>
        </aside>
      </div>
    </div>
  )
}
