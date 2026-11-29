import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, Building2, CalendarDays, CheckCircle2, Clock, MapPin, Plus, Users, X } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext'
import { ApiError, espacosApi, type AgendaEspacoApi, type EspacoApi } from '@/lib/api'
import { cn } from '@/lib/cn'
import { Alert, Badge, Button, Card, Input, PageHeader, StatCard } from '@/components/ui'

const statusInfo = {
  livre: { label: 'Livre', tone: 'green' },
  ocupado: { label: 'Ocupado agora', tone: 'amber' },
  reservado: { label: 'Reservado hoje', tone: 'blue' },
} as const
const DIAS = { SEG: 'Seg', TER: 'Ter', QUA: 'Qua', QUI: 'Qui', SEX: 'Sex', SAB: 'Sáb', DOM: 'Dom' } as const

/** Espaços e reservas no modo integrado (RF-13.1 a RF-13.3). */
export function EspacosIntegrado() {
  const { usuario } = useAuth()
  const admin = usuario?.papel === 'ADMIN'
  const [espacos, setEspacos] = useState<EspacoApi[] | null>(null)
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const [agenda, setAgenda] = useState<AgendaEspacoApi | null>(null)
  const [semana, setSemana] = useState<string | undefined>(undefined)
  const [criando, setCriando] = useState(false)
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)
  const [erros, setErros] = useState<Record<string, string>>({})

  const carregar = useCallback(async () => {
    const { espacos: lista } = await espacosApi.listar()
    setEspacos(lista)
    setSelecionado((atual) => atual ?? lista[0]?.id ?? null)
  }, [])

  const carregarAgenda = useCallback(async () => {
    if (!selecionado) return
    setAgenda((await espacosApi.agenda(selecionado, semana)).agenda)
  }, [selecionado, semana])

  useEffect(() => {
    carregar().catch(() => setEspacos([]))
  }, [carregar])
  useEffect(() => {
    carregarAgenda().catch(() => setAgenda(null))
  }, [carregarAgenda])

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setMensagem(null)
    setErros({})
    try {
      await acao()
      setMensagem({ tom: 'success', texto: sucesso })
      await Promise.all([carregar(), carregarAgenda()])
      return true
    } catch (falha) {
      if (!(falha instanceof ApiError)) throw falha
      setErros(Object.fromEntries(Object.keys(falha.campos).map((nome) => [nome, falha.campo(nome) ?? ''])))
      setMensagem({ tom: 'danger', texto: falha.message })
      return false
    }
  }

  const lista = espacos ?? []
  const contar = (status: EspacoApi['status']) => lista.filter((espaco) => espaco.status === status).length
  const espaco = lista.find((item) => item.id === selecionado)
  const mudarSemana = (dias: number) => {
    if (!agenda) return
    const data = new Date(`${agenda.semana}T12:00:00`)
    data.setDate(data.getDate() + dias)
    setSemana(data.toISOString().slice(0, 10))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Espaços"
        title="Espaços e reservas"
        description="Disponibilidade de quadras, piscina e salas. As reservas não podem colidir com outra reserva nem com as aulas das turmas."
        actions={
          admin ? (
            <Button size="md" icon={Plus} onClick={() => setCriando((valor) => !valor)}>
              {criando ? 'Fechar' : 'Novo espaço'}
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={MapPin} label="Espaços cadastrados" value={lista.length} tone="gray" />
        <StatCard icon={Building2} label="Livres agora" value={contar('livre')} tone="green" />
        <StatCard icon={Clock} label="Ocupados agora" value={contar('ocupado')} tone="amber" />
        <StatCard icon={Users} label="Com reserva hoje" value={contar('reservado')} tone="blue" />
      </div>

      {mensagem ? <Alert tone={mensagem.tom} icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle} title={mensagem.texto} /> : null}

      {criando ? (
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">Novo espaço (RF-13.1)</h2>
          <form
            className="mt-4 grid gap-3 md:grid-cols-4"
            onSubmit={async (event) => {
              event.preventDefault()
              const form = new FormData(event.currentTarget)
              const campo = (nome: string) => String(form.get(nome) ?? '').trim()
              const ok = await executar(
                () => espacosApi.criar({ nome: campo('nome'), tipo: campo('tipo'), capacidade: Number(campo('capacidade')), responsavel: campo('responsavel') }),
                'Espaço cadastrado.',
              )
              if (ok) setCriando(false)
            }}
          >
            <Input label="Nome" name="nome" placeholder="Quadra Externa" error={erros.nome} required />
            <Input label="Tipo" name="tipo" placeholder="Quadra" error={erros.tipo} required />
            <Input label="Capacidade" name="capacidade" type="number" min={1} defaultValue="40" error={erros.capacidade} />
            <Input label="Responsável" name="responsavel" defaultValue="Coordenação de Esportes" error={erros.responsavel} />
            <div className="md:col-span-4">
              <Button type="submit" size="md">
                Cadastrar
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {lista.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSelecionado(item.id)
              setSemana(undefined)
            }}
            className={cn(
              'rounded-2xl border bg-white p-4 text-left shadow-card transition-all',
              item.id === selecionado ? 'border-brand-600 ring-1 ring-brand-600' : 'border-ink-200/80 hover:border-brand-300',
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <MapPin className="h-4 w-4" aria-hidden />
              </span>
              <Badge tone={statusInfo[item.status].tone}>{statusInfo[item.status].label}</Badge>
            </div>
            <p className="mt-3 text-[13px] font-semibold text-ink-900">{item.nome}</p>
            <p className="text-[10px] text-ink-400">
              {item.tipo} · capacidade {item.capacidade}
            </p>
            {item.agora ? <p className="mt-2 truncate text-[11px] text-amber-800">Agora: {item.agora}</p> : null}
            <p className="mt-2 text-[10px] text-ink-400">{item.hoje.length ? `${item.hoje.length} uso(s) hoje` : 'Sem uso hoje'}</p>
          </button>
        ))}
      </div>

      {espaco && agenda ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-5">
              <div>
                <p className="eyebrow">Grade semanal · RF-13.2</p>
                <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">{espaco.nome}</h2>
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <Button size="sm" variant="ghost" onClick={() => mudarSemana(-7)}>
                  ← Semana anterior
                </Button>
                <span className="text-ink-500">Semana de {agenda.semana.split('-').reverse().join('/')}</span>
                <Button size="sm" variant="ghost" onClick={() => mudarSemana(7)}>
                  Próxima →
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-px bg-ink-100 sm:grid-cols-7">
              {agenda.dias.map((dia) => (
                <div key={dia.data} className="min-h-[140px] bg-white p-2.5">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-ink-400">
                    {DIAS[dia.dia]} {dia.data.slice(8, 10)}/{dia.data.slice(5, 7)}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {dia.itens.map((item) => (
                      <div
                        key={`${item.tipo}-${item.id}`}
                        className={cn('rounded-lg px-2 py-1.5 text-[10px] leading-snug', item.tipo === 'aula' ? 'bg-brand-50 text-brand-900' : 'bg-blue-50 text-blue-900')}
                      >
                        <p className="font-semibold">
                          {item.inicio}–{item.fim}
                        </p>
                        <p className="truncate">{item.titulo}</p>
                        {item.tipo === 'reserva' ? (
                          <button
                            type="button"
                            onClick={() => executar(() => espacosApi.cancelarReserva(item.id), 'Reserva cancelada.')}
                            className="mt-0.5 inline-flex items-center gap-0.5 text-[9px] font-semibold text-blue-700 hover:text-danger"
                          >
                            <X className="h-2.5 w-2.5" aria-hidden /> cancelar
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-4 border-t border-ink-100 px-5 py-3 text-[10px] text-ink-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-brand-100" /> Aula de turma
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded bg-blue-100" /> Reserva
              </span>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 font-display text-[15px] font-bold text-ink-950">
              <CalendarDays className="h-4 w-4 text-brand-700" aria-hidden /> Reservar {espaco.nome}
            </h2>
            <form
              className="mt-4 space-y-3"
              onSubmit={async (event) => {
                event.preventDefault()
                const formulario = event.currentTarget
                const form = new FormData(formulario)
                const campo = (nome: string) => String(form.get(nome) ?? '').trim()
                const ok = await executar(
                  () => espacosApi.reservar(espaco.id, { data: campo('data'), horaInicio: campo('horaInicio'), horaFim: campo('horaFim'), finalidade: campo('finalidade') }),
                  'Reserva confirmada.',
                )
                if (ok) formulario.reset()
              }}
            >
              <Input label="Data" name="data" type="date" error={erros.data} required />
              <div className="grid grid-cols-2 gap-2">
                <Input label="Início" name="horaInicio" type="time" defaultValue="14:00" error={erros.horaInicio} />
                <Input label="Término" name="horaFim" type="time" defaultValue="16:00" error={erros.horaFim} />
              </div>
              <Input label="Finalidade" name="finalidade" placeholder="Treino extra, evento, jogo…" error={erros.finalidade} required />
              <Button type="submit" size="md" className="w-full justify-center">
                Reservar
              </Button>
            </form>
            <p className="mt-3 text-[11px] text-ink-400">O sistema recusa horários que colidem com aulas das turmas ou com outras reservas (RF-13.3).</p>
          </Card>
        </div>
      ) : null}
    </div>
  )
}
