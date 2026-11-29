import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Bell, CalendarDays, Check, CheckCircle2, ClipboardCheck, Clock, MapPin, Trophy, UserPlus, Users } from 'lucide-react'
import { useModalidades } from '@/data/catalogo'
import { useTorneios } from '@/data/torneios'
import { modalidades as modalidadesMock } from '@/data/mock'
import { ApiError, equipesApi, inscricoesApi, torneiosApi, type EquipeApi, type InscricaoApi, type PartidaApi } from '@/lib/api'
import { BarChart } from '@/components/charts'
import { Alert, Badge, ButtonLink, Card, PageHeader, StatCard } from '@/components/ui'
import { SportIcon } from '@/components/Brand'

const sportDe = (slug: string) => modalidadesMock.find((item) => item.slug === slug)?.sport ?? 'futsal'
const GENEROS = { MASCULINO: 'Masculino', FEMININO: 'Feminino', MISTO: 'Misto' } as const

/** Painel da atlética com dados reais: elencos, torneios, homologação e próximo jogo. */
export function PainelAtleticaIntegrado() {
  const { modalidades } = useModalidades()
  const { torneios } = useTorneios()
  const [equipes, setEquipes] = useState<EquipeApi[]>([])
  const [pendentes, setPendentes] = useState<InscricaoApi[]>([])
  const [proximo, setProximo] = useState<{ torneio: string; slug: string; partida: PartidaApi } | null>(null)
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)

  const carregar = useCallback(async () => {
    const [{ equipes: lista }, { inscricoes }] = await Promise.all([equipesApi.listar(), inscricoesApi.pendentes()])
    setEquipes(lista)
    setPendentes(inscricoes)

    // Próximo jogo de uma equipe da atlética, nos torneios em andamento.
    const minhas = new Set(lista.map((equipe) => equipe.id))
    const emAndamento = [...new Set(lista.flatMap((equipe) => equipe.torneios.filter((t) => t.situacaoTorneio === 'andamento' && t.status === 'APROVADA').map((t) => t.slug)))]
    for (const slug of emAndamento) {
      const { torneio } = await torneiosApi.detalhar(slug)
      const jogo = torneio.partidas
        .filter((partida) => partida.status !== 'HOMOLOGADA' && (minhas.has(partida.equipeA?.id ?? '') || minhas.has(partida.equipeB?.id ?? '')))
        .sort((a, b) => (a.inicio ?? '').localeCompare(b.inicio ?? ''))[0]
      if (jogo) {
        setProximo({ torneio: torneio.nome, slug, partida: jogo })
        return
      }
    }
    setProximo(null)
  }, [])

  useEffect(() => {
    carregar().catch(() => undefined)
  }, [carregar])

  async function homologar(inscricao: InscricaoApi) {
    try {
      await inscricoesApi.homologar(inscricao.id)
      setMensagem({ tom: 'success', texto: `Inscrição de ${inscricao.aluno?.nome} homologada.` })
      await carregar()
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível homologar.' })
    }
  }

  const atletica = equipes[0]?.atletica.nome ?? 'Atlética'
  const atletas = new Set(equipes.flatMap((equipe) => equipe.atletas.map((atleta) => atleta.usuarioId))).size
  const relevantes = useMemo(
    () =>
      torneios.filter(
        (torneio) =>
          torneio.status !== 'encerrado' &&
          (torneio.organizador === atletica || equipes.some((equipe) => equipe.torneios.some((t) => t.slug === torneio.slug))),
      ),
    [torneios, equipes, atletica],
  )
  const inscritos = modalidades.map((modalidade) => ({ label: modalidade.nome, value: modalidade.inscritos })).sort((a, b) => b.value - a.value)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={atletica}
        title="Painel da atlética"
        description="Gerencie equipes, vincule atletas, acompanhe torneios e homologue inscrições."
        actions={
          <>
            <ButtonLink to="/gestao/equipes" variant="secondary" size="md" icon={UserPlus}>
              Vincular atleta
            </ButtonLink>
            <ButtonLink to="/gestao/torneios" size="md" icon={Trophy}>
              Torneios
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Users} label="Atletas vinculados" value={atletas} tone="green" hint="Em todas as equipes da atlética" />
        <StatCard icon={Trophy} label="Equipes" value={equipes.length} hint={`${new Set(equipes.map((e) => e.modalidade.slug)).size} modalidades`} tone="lime" />
        <StatCard icon={CalendarDays} label="Torneios ativos" value={relevantes.length} hint="Organizados ou com equipe inscrita" tone="amber" />
        <StatCard icon={ClipboardCheck} label="Inscrições pendentes" value={pendentes.length} tone="blue" hint="Alunos aguardando homologação" />
      </div>

      {mensagem ? <Alert tone={mensagem.tom} icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle} title={mensagem.texto} /> : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-100 p-5">
              <div>
                <p className="eyebrow">Homologação</p>
                <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Inscrições em turmas para revisar</h2>
              </div>
              <Badge tone="amber">{pendentes.length} pendentes</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead>
                  <tr className="border-b border-ink-200 bg-ink-50/60 text-[10px] uppercase tracking-wider text-ink-400">
                    <th className="px-5 py-2.5 font-semibold">Atleta</th>
                    <th className="px-3 py-2.5 font-semibold">Modalidade</th>
                    <th className="px-3 py-2.5 font-semibold">Turma</th>
                    <th className="px-3 py-2.5 font-semibold">Protocolo</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Homologar</th>
                  </tr>
                </thead>
                <tbody>
                  {pendentes.slice(0, 8).map((inscricao) => (
                    <tr key={inscricao.id} className="border-b border-ink-100 last:border-0">
                      <td className="px-5 py-3 text-[12px] font-medium text-ink-900">{inscricao.aluno?.nome}</td>
                      <td className="px-3 py-3 text-[12px] text-ink-500">{inscricao.modalidade.nome}</td>
                      <td className="px-3 py-3 text-[12px] text-ink-500">{inscricao.turma.nome}</td>
                      <td className="px-3 py-3 text-[11px] text-ink-400">{inscricao.protocolo}</td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          disabled={Boolean(inscricao.prazoConfirmacao)}
                          title={inscricao.prazoConfirmacao ? 'Aguardando o aluno confirmar a vaga da fila' : undefined}
                          aria-label={`Homologar inscrição de ${inscricao.aluno?.nome}`}
                          onClick={() => homologar(inscricao)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700 hover:bg-brand-100 disabled:opacity-40"
                        >
                          <Check className="h-4 w-4" aria-hidden />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {!pendentes.length ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-6 text-center text-[12px] text-ink-400">
                        Nenhuma inscrição pendente.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Equipes</p>
                <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Minhas equipes</h2>
              </div>
              <ButtonLink to="/gestao/equipes" variant="secondary" size="sm" iconRight={ArrowRight}>
                Gerenciar
              </ButtonLink>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {equipes.map((equipe) => (
                <Link key={equipe.id} to="/gestao/equipes" className="rounded-xl border border-ink-200/80 p-3.5 transition-colors hover:border-brand-300 hover:bg-brand-50/30">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                      <SportIcon sport={sportDe(equipe.modalidade.slug)} className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold text-ink-900">{equipe.nome}</p>
                      <p className="text-[10px] text-ink-400">
                        {equipe.modalidade.nome} · {GENEROS[equipe.genero]}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <span className="text-[10px] text-ink-400">{equipe.elenco.atual} atletas</span>
                    <Badge tone={equipe.elenco.aptaParaTorneio ? 'green' : 'amber'}>{equipe.elenco.aptaParaTorneio ? 'Apta para torneios' : 'Em formação'}</Badge>
                  </div>
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Participação</p>
                <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Alunos inscritos por modalidade</h2>
              </div>
              <Badge tone="outline">2026.2</Badge>
            </div>
            <BarChart data={inscritos.slice(0, 6)} className="mt-4" height={170} />
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="overflow-hidden">
            <div className="relative bg-brand-950 p-5 text-white">
              <div className="bg-dots absolute inset-0 opacity-25" />
              <div className="relative">
                {proximo ? (
                  <>
                    <Badge tone="lime">
                      {proximo.partida.fase} · {proximo.torneio}
                    </Badge>
                    <div className="mt-4 flex items-center justify-between gap-2 text-[13px] font-semibold">
                      <span className="truncate">{proximo.partida.equipeA?.nome ?? 'A definir'}</span>
                      <span className="font-display text-sm text-white/40">
                        {proximo.partida.status === 'EM_ANDAMENTO' ? `${proximo.partida.placarA} x ${proximo.partida.placarB}` : 'x'}
                      </span>
                      <span className="truncate text-right">{proximo.partida.equipeB?.nome ?? 'A definir'}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-white/50">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" aria-hidden />{' '}
                        {proximo.partida.inicio ? new Date(proximo.partida.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'A definir'}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" aria-hidden /> {proximo.partida.local ?? '—'}
                      </span>
                    </div>
                    <ButtonLink to={`/torneios/${proximo.slug}`} variant="lime" size="sm" className="mt-4 w-full justify-center" iconRight={ArrowRight}>
                      Ver torneio
                    </ButtonLink>
                  </>
                ) : (
                  <>
                    <Badge tone="lime">Próximo jogo</Badge>
                    <p className="mt-3 text-[13px] text-white/70">Nenhum jogo agendado para as equipes da atlética.</p>
                  </>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-[15px] font-bold text-ink-950">Torneios</h2>
            <ul className="mt-3 space-y-2">
              {relevantes.map((torneio) => (
                <li key={torneio.slug}>
                  <Link to={`/gestao/torneios/${torneio.slug}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-[12px] hover:bg-ink-50">
                    <span className="truncate font-medium text-ink-800">{torneio.nome}</span>
                    <Badge tone={torneio.organizador === atletica ? 'lime' : 'outline'}>{torneio.organizador === atletica ? 'Organizamos' : 'Participamos'}</Badge>
                  </Link>
                </li>
              ))}
              {!relevantes.length ? <li className="text-[11px] text-ink-400">Nenhum torneio ativo.</li> : null}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-[15px] font-bold text-ink-950">Ações rápidas</h2>
            <div className="mt-3 space-y-1">
              {[
                { label: 'Vincular atleta a uma equipe', icon: UserPlus, to: '/gestao/equipes' },
                { label: 'Criar novo torneio', icon: Trophy, to: '/gestao/torneios' },
                { label: 'Publicar comunicado', icon: Bell, to: '/gestao/noticias' },
              ].map((acao) => (
                <Link
                  key={acao.label}
                  to={acao.to}
                  className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-[12px] font-medium text-ink-600 transition-colors hover:bg-ink-50 hover:text-ink-900"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <acao.icon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <span className="flex-1">{acao.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-ink-300" aria-hidden />
                </Link>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}
