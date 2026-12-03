import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, BarChart3, ClipboardCheck, Download, MapPin, Newspaper, ShieldCheck, TrendingUp, Trophy, UserCog, Users } from 'lucide-react'
import { useTorneios } from '@/data/torneios'
import { adminApi, relatoriosApi, type AtleticaApi, type PainelRelatoriosApi } from '@/lib/api'
import { BarChart, Donut, Heatmap } from '@/components/charts'
import { Badge, Button, ButtonLink, Card, PageHeader, StatCard } from '@/components/ui'
import { StatusBadge } from '@/components/cards'

/** Painel da coordenação com dados reais (RF-07.4): indicadores, ocupação, pendências e atléticas. */
export function PainelAdminIntegrado() {
  const [painel, setPainel] = useState<PainelRelatoriosApi | null>(null)
  const [atleticas, setAtleticas] = useState<AtleticaApi[]>([])
  const [saude, setSaude] = useState<{ status: string; banco: string } | null>(null)
  const { torneios } = useTorneios()

  useEffect(() => {
    relatoriosApi.painel().then(({ painel: dados }) => setPainel(dados)).catch(() => undefined)
    adminApi.atleticas().then(({ atleticas: lista }) => setAtleticas(lista)).catch(() => undefined)
    adminApi.saude().then(setSaude).catch(() => setSaude({ status: 'indisponivel', banco: 'indisponivel' }))
  }, [])

  const i = painel?.indicadores
  const pendencias = i ? i.pendencias.inscricoes + i.pendencias.equipes : 0

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Coordenação de Esportes"
        title="Painel administrativo"
        description="Visão geral das inscrições, da ocupação dos espaços e das pendências do semestre."
        actions={
          <>
            <Button variant="secondary" size="md" icon={Download} onClick={() => relatoriosApi.exportar('inscritos')}>
              Exportar inscritos
            </Button>
            <ButtonLink to="/admin/relatorios" size="md" icon={BarChart3}>
              Relatórios
            </ButtonLink>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={ClipboardCheck} label="Inscrições no semestre" value={i?.inscricoes ?? '—'} tone="green" hint={painel ? `Semestre ${painel.semestre}` : ''} />
        <StatCard icon={TrendingUp} label="Ocupação média" value={i ? `${i.ocupacaoMedia}%` : '—'} tone="lime" hint={i ? `Média das ${i.turmasAtivas} turmas ativas` : ''} />
        <StatCard icon={Users} label="Atléticas ativas" value={i?.atleticasAtivas ?? '—'} hint={`${atleticas.reduce((t, a) => t + a.equipes, 0)} equipes cadastradas`} tone="blue" />
        <StatCard icon={AlertTriangle} label="Pendências" value={pendencias} tone="amber" hint={i ? `${i.pendencias.inscricoes} inscrições · ${i.pendencias.equipes} equipes` : ''} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="p-5">
            <p className="eyebrow">Inscrições</p>
            <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Inscrições por modalidade</h2>
            {painel ? <BarChart data={painel.inscritosPorModalidade} className="mt-5" height={200} highlightIndex={0} /> : null}
          </Card>
          <Card className="p-5">
            <p className="eyebrow">Espaços</p>
            <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Ocupação por dia e horário</h2>
            {painel ? (
              <Heatmap
                rows={painel.mapaOcupacao.linhas.map((linha) => linha.dia)}
                columns={painel.mapaOcupacao.colunas}
                values={painel.mapaOcupacao.linhas.map((linha) => linha.valores)}
                className="mt-5"
              />
            ) : null}
          </Card>

          <Card className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-100 p-5">
              <div>
                <p className="eyebrow">Homologação</p>
                <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Solicitações pendentes</h2>
              </div>
              <ButtonLink to="/admin/modalidades" variant="ghost" size="sm" iconRight={ArrowRight}>
                Homologar
              </ButtonLink>
            </div>
            <div className="divide-y divide-ink-100">
              {(painel?.inscricoesRecentes ?? []).map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-3 px-5 py-3 text-[12px]">
                  <span className="font-medium text-ink-900">{item.atleta}</span>
                  <span className="text-ink-500">
                    {item.modalidade} · {item.turma}
                  </span>
                  <span className="text-[11px] text-ink-400">{new Date(item.criadoEm).toLocaleDateString('pt-BR')}</span>
                </div>
              ))}
              {painel && !painel.inscricoesRecentes.length ? <p className="px-5 py-4 text-[12px] text-ink-400">Nenhuma pendência.</p> : null}
            </div>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="font-display text-[15px] font-bold text-ink-950">Ocupação geral</h2>
            <Donut value={i?.ocupacaoMedia ?? 0} label={i ? `${i.ocupacaoMedia}%` : '—'} sublabel="das vagas" className="mt-4" />
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-[15px] font-bold text-ink-950">Status do sistema</h2>
            <ul className="mt-3 space-y-2 text-[12px]">
              <li className="flex items-center justify-between">
                <span className="text-ink-500">API</span>
                <Badge tone={saude?.status === 'ok' ? 'green' : 'red'}>{saude?.status === 'ok' ? 'Online' : 'Com falha'}</Badge>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-ink-500">Banco de dados</span>
                <Badge tone={saude?.banco === 'ok' ? 'green' : 'red'}>{saude?.banco === 'ok' ? 'Online' : 'Indisponível'}</Badge>
              </li>
              <li className="flex items-center justify-between">
                <span className="text-ink-500">Alertas de frequência</span>
                <Badge tone={i?.alertasFrequencia ? 'amber' : 'green'}>{i?.alertasFrequencia ?? 0}</Badge>
              </li>
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-[15px] font-bold text-ink-950">Ações rápidas</h2>
            <div className="mt-3 space-y-1">
              {[
                { label: 'Usuários e atléticas', icon: UserCog, to: '/admin/usuarios' },
                { label: 'Registrar chamada', icon: ClipboardCheck, to: '/admin/chamada' },
                { label: 'Publicar edital', icon: Newspaper, to: '/admin/noticias' },
                { label: 'Reservar espaço', icon: MapPin, to: '/admin/espacos' },
                { label: 'Auditoria', icon: ShieldCheck, to: '/admin/relatorios#auditoria' },
              ].map((acao) => (
                <Link key={acao.label} to={acao.to} className="flex items-center gap-2.5 rounded-lg px-2 py-2 text-[12px] font-medium text-ink-600 hover:bg-ink-50 hover:text-ink-900">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <acao.icon className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <span className="flex-1">{acao.label}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-ink-300" aria-hidden />
                </Link>
              ))}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-bold text-ink-950">Atléticas</h2>
              <Link to="/admin/usuarios" className="text-[11px] font-semibold text-brand-700">
                Gerenciar
              </Link>
            </div>
            <ul className="mt-3 space-y-2">
              {atleticas.map((atletica) => (
                <li key={atletica.id} className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-ink-800">{atletica.nome}</span>
                  <span className="text-[11px] text-ink-400">{atletica.atletas} atletas</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-bold text-ink-950">Torneios em andamento</h2>
              <Trophy className="h-4 w-4 text-amber-500" aria-hidden />
            </div>
            <ul className="mt-3 space-y-2">
              {torneios
                .filter((torneio) => torneio.status !== 'encerrado')
                .slice(0, 4)
                .map((torneio) => (
                  <li key={torneio.slug}>
                    <Link to={`/admin/torneios/${torneio.slug}`} className="flex items-center justify-between gap-2 text-[12px] hover:text-brand-700">
                      <span className="truncate font-medium text-ink-800">{torneio.nome}</span>
                      <StatusBadge status={torneio.status} />
                    </Link>
                  </li>
                ))}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  )
}
