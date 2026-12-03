import { AlertTriangle, Building2, Clock, MapPin, Users } from 'lucide-react'
import { espacos } from '@/data/mock'
import type { Espaco } from '@/data/types'
import { Badge, Card, PageHeader, StatCard } from '@/components/ui'
import { apiHabilitada } from '@/lib/api'
import { EspacosIntegrado } from './EspacosIntegrado'

const statusInfo: Record<Espaco['status'], { label: string; tone: 'green' | 'amber' | 'blue' }> = {
  livre: { label: 'Livre', tone: 'green' },
  ocupado: { label: 'Ocupado', tone: 'amber' },
  reservado: { label: 'Reservado', tone: 'blue' },
}

export function Espacos() {
  return apiHabilitada ? <EspacosIntegrado /> : <EspacosPrototipo />
}

/** Versão do protótipo (GitHub Pages), com os dados de src/data/mock.ts. */
function EspacosPrototipo() {
  const livres = espacos.filter((espaco) => espaco.status === 'livre').length
  const ocupados = espacos.filter((espaco) => espaco.status === 'ocupado').length
  const reservados = espacos.filter((espaco) => espaco.status === 'reservado').length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Coordenação · Espaços"
        title="Espaços e reservas"
        description="Disponibilidade de quadras, piscina e demais espaços, com sinalização de conflito entre treino e grade de aulas."
        actions={<Badge tone="outline">{espacos.length} espaços</Badge>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={MapPin} label="Espaços cadastrados" value={espacos.length} tone="gray" />
        <StatCard icon={Building2} label="Livres agora" value={livres} tone="green" />
        <StatCard icon={Clock} label="Ocupados" value={ocupados} tone="amber" />
        <StatCard icon={Users} label="Reservados" value={reservados} tone="blue" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {espacos.map((espaco) => {
          const info = statusInfo[espaco.status]
          return (
            <Card key={espaco.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <MapPin className="h-5 w-5" aria-hidden />
                </span>
                <Badge tone={info.tone}>{info.label}</Badge>
              </div>
              <h3 className="mt-3 font-display text-[16px] font-bold text-ink-950">{espaco.nome}</h3>
              <p className="text-[11px] text-ink-400">{espaco.tipo}</p>
              <div className="mt-3 space-y-1.5 text-[12px] text-ink-500">
                <p className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 shrink-0 text-ink-300" aria-hidden /> Capacidade: {espaco.capacidade}
                </p>
                <p className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-ink-300" aria-hidden /> {espaco.horarios}
                </p>
              </div>
              <p className="mt-3 border-t border-ink-100 pt-3 text-[11px] text-ink-400">Responsável: {espaco.responsavel}</p>
              {espaco.conflitoAula ? (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                  Conflito com a grade de aulas no horário reservado.
                </div>
              ) : null}
            </Card>
          )
        })}
      </div>
    </div>
  )
}
