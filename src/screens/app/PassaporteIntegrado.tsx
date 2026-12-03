import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, CalendarDays, CheckCircle2, Download, Flame, Lock, MapPin, Medal, ShieldCheck, Star, Trophy } from 'lucide-react'
import { useIdentidade } from '@/auth/useIdentidade'
import { modalidades as modalidadesMock } from '@/data/mock'
import { ApiError, passaporteApi, type PassaporteApi, type RankingApi } from '@/lib/api'
import { cn } from '@/lib/cn'
import { Alert, Badge, Button, Card, PageHeader, Progress } from '@/components/ui'
import { SportIcon } from '@/components/Brand'

const medalhaInfo = {
  ouro: { label: 'Ouro', className: 'bg-amber-100 text-amber-800' },
  prata: { label: 'Prata', className: 'bg-slate-100 text-slate-700' },
  bronze: { label: 'Bronze', className: 'bg-orange-100 text-orange-800' },
} as const

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const mesAno = (data: string) => {
  const [ano, mes] = data.split('-').map(Number)
  return `${MESES[mes - 1]} ${ano}`
}
const sportDe = (slug: string) => modalidadesMock.find((item) => item.slug === slug)?.sport ?? 'futsal'

/**
 * Passaporte esportivo no modo integrado (RF-05, RF-15): tudo calculado pela
 * API a partir de inscrições, presenças e resultados de torneios.
 * "Baixar PDF" usa a impressão do navegador (Salvar como PDF).
 */
export function PassaporteIntegrado() {
  const identidade = useIdentidade()
  const [dados, setDados] = useState<PassaporteApi | null>(null)
  const [ranking, setRanking] = useState<RankingApi | null>(null)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() => {
    passaporteApi
      .obter()
      .then(({ passaporte }) => setDados(passaporte))
      .catch((falha) => setErro(falha instanceof ApiError ? falha.message : 'Não foi possível carregar o passaporte.'))
    passaporteApi
      .ranking()
      .then(({ ranking: resposta }) => setRanking(resposta))
      .catch(() => setRanking(null))
  }, [])

  if (erro) return <Alert tone="danger" title={erro} />
  if (!dados) return <Card className="p-8 text-center text-[13px] text-ink-400">Carregando passaporte…</Card>

  const percentuais = dados.modalidadesAtivas.map((item) => item.frequencia.percentual).filter((valor): valor is number => valor !== null)
  const frequencia = percentuais.length ? Math.round(percentuais.reduce((a, b) => a + b, 0) / percentuais.length) : null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Passaporte esportivo"
        title="Sua trajetória no esporte"
        description="Um registro das suas modalidades, competições, medalhas e frequência no IFAL Campus Maceió."
        actions={
          <Button variant="secondary" size="md" icon={Download} onClick={() => window.print()}>
            Baixar PDF
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="relative bg-brand-950 p-6 text-white md:p-8">
          <div className="bg-dots absolute inset-0 opacity-30" />
          <div className="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <span aria-hidden className="flex h-20 w-20 items-center justify-center rounded-2xl bg-white/10 font-display text-2xl font-bold ring-4 ring-white/10">
                {identidade.iniciais}
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight">{dados.atleta.nome}</h2>
                  <Badge tone="lime">Atleta</Badge>
                </div>
                <p className="mt-1 text-[12px] text-white/60">
                  {dados.atleta.matricula} · {dados.atleta.curso ?? dados.atleta.email}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-white/45">
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3 w-3" aria-hidden /> Desde {dados.atleta.desde}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" aria-hidden /> IFAL Campus Maceió
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="h-3 w-3 text-lime-300" aria-hidden /> Vínculo verificado
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {dados.modalidadesAtivas.map((item) => (
                <span key={item.modalidade.slug} className="rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] text-white/70">
                  {item.modalidade.nome}
                </span>
              ))}
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 divide-x divide-ink-100 md:grid-cols-4">
          {[
            { label: 'Modalidades ativas', value: dados.modalidadesAtivas.length, icon: Trophy },
            { label: 'Torneios', value: dados.estatisticas.torneios, icon: CalendarDays },
            { label: 'Medalhas', value: dados.medalhas.total, icon: Medal },
            { label: 'Frequência', value: frequencia === null ? '—' : `${frequencia}%`, icon: Flame },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-3 p-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <item.icon className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <p className="font-display text-xl font-bold leading-none text-ink-950 tabular">{item.value}</p>
                <p className="mt-0.5 text-[10px] text-ink-400">{item.label}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-6">
            <p className="eyebrow">Competições</p>
            <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-ink-950">Histórico de participações</h2>
            {dados.historico.length ? (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-ink-200 text-[10px] uppercase tracking-wider text-ink-400">
                      <th className="py-2 pr-3 font-semibold">Torneio</th>
                      <th className="px-3 py-2 font-semibold">Participação</th>
                      <th className="px-3 py-2 font-semibold">Resultado</th>
                      <th className="px-3 py-2 text-right font-semibold">Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dados.historico.map((item) => (
                      <tr key={`${item.slug}-${item.participacao}`} className="border-b border-ink-100 last:border-0">
                        <td className="py-3 pr-3">
                          <Link to={`/torneios/${item.slug}`} className="text-[12px] font-medium text-ink-900 hover:text-brand-700">
                            {item.nome}
                          </Link>
                          <p className="text-[10px] text-ink-400">{item.modalidade}</p>
                        </td>
                        <td className="px-3 py-3 text-[12px] text-ink-500">{item.participacao}</td>
                        <td className="px-3 py-3">
                          <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-700">
                            {item.medalha ? <Medal className="h-3.5 w-3.5 text-gold" aria-hidden /> : null} {item.resultado}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right text-[11px] text-ink-400">{mesAno(item.data)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="mt-4 text-[12px] text-ink-400">Nenhum torneio ainda. Sua equipe ou você podem se inscrever pelos torneios abertos.</p>
            )}
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="eyebrow">Desempenho</p>
                <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-ink-950">Frequência por modalidade</h2>
              </div>
              <Badge tone="outline">Mínimo de {dados.frequenciaMinima}%</Badge>
            </div>
            <div className="mt-5 space-y-4">
              {dados.modalidadesAtivas.map((item) => (
                <div key={item.modalidade.slug} className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                    <SportIcon sport={sportDe(item.modalidade.slug)} className="h-4 w-4" />
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-ink-700">
                        {item.modalidade.nome} · {item.turma}
                      </span>
                      <span className={cn('font-semibold tabular', item.frequencia.abaixoDoMinimo ? 'text-amber-700' : 'text-ink-800')}>
                        {item.frequencia.percentual === null ? '—' : `${item.frequencia.percentual}%`}
                      </span>
                    </div>
                    <Progress value={item.frequencia.percentual ?? 0} tone={item.frequencia.abaixoDoMinimo ? 'amber' : 'brand'} size="sm" className="mt-1" />
                    {item.alertaFrequencia ? <p className="mt-1 text-[10px] font-medium text-amber-700">Alerta de frequência abaixo do mínimo.</p> : null}
                  </div>
                </div>
              ))}
              {!dados.modalidadesAtivas.length ? <p className="text-[12px] text-ink-400">Nenhuma turma homologada ainda.</p> : null}
            </div>
            <div className="mt-6 grid grid-cols-3 gap-3 border-t border-ink-100 pt-4">
              {[
                { label: 'Treinos registrados', value: dados.estatisticas.treinos },
                { label: 'Provas individuais', value: dados.estatisticas.provas },
                { label: 'Pódios', value: dados.estatisticas.podios },
              ].map((item) => (
                <div key={item.label}>
                  <p className="font-display text-lg font-bold text-ink-950 tabular">{item.value}</p>
                  <p className="text-[10px] text-ink-400">{item.label}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-bold text-ink-950">Medalhas</h2>
              <Award className="h-4 w-4 text-gold" aria-hidden />
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2">
              {(['ouro', 'prata', 'bronze'] as const).map((tipo) => (
                <div key={tipo} className={cn('rounded-xl p-3 text-center', medalhaInfo[tipo].className)}>
                  <Medal className="mx-auto h-5 w-5" aria-hidden />
                  <p className="mt-1 font-display text-xl font-bold tabular">{dados.medalhas[tipo]}</p>
                  <p className="text-[9px] font-semibold uppercase tracking-wider">{medalhaInfo[tipo].label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2.5">
              {dados.medalhas.lista.map((item) => (
                <div key={`${item.slug}-${item.participacao}`} className="flex items-start gap-2.5">
                  <span className={cn('mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full', medalhaInfo[item.medalha!].className)}>
                    <Medal className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  <div>
                    <p className="text-[11px] font-semibold leading-snug text-ink-800">
                      {medalhaInfo[item.medalha!].label} · {item.resultado}
                    </p>
                    <p className="text-[10px] text-ink-400">
                      {item.nome} · {item.participacao}
                    </p>
                  </div>
                </div>
              ))}
              {!dados.medalhas.total ? <p className="text-[11px] text-ink-400">Ainda sem medalhas.</p> : null}
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[15px] font-bold text-ink-950">Conquistas</h2>
              <Star className="h-4 w-4 text-lime-500" aria-hidden />
            </div>
            <ul className="mt-3 space-y-2">
              {dados.conquistas.map((item) => (
                <li key={item.id} className={cn('flex items-start gap-2.5 rounded-xl p-2', item.conquistada ? 'bg-brand-50' : 'bg-ink-50/60 opacity-70')}>
                  {item.conquistada ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" aria-hidden />
                  ) : (
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" aria-hidden />
                  )}
                  <div>
                    <p className="text-[11px] font-semibold text-ink-800">{item.titulo}</p>
                    <p className="text-[10px] text-ink-400">{item.descricao}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          {ranking ? <CardRanking ranking={ranking} /> : null}
        </aside>
      </div>
    </div>
  )
}

/** RF-15.1 — ranking mensal de treinos (10 pontos por presença). Usado também na visão geral. */
export function CardRanking({ ranking }: { ranking: RankingApi }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[15px] font-bold text-ink-950">Ranking de atividades</h2>
        <Trophy className="h-4 w-4 text-amber-500" aria-hidden />
      </div>
      <p className="mt-1 text-[10px] text-ink-400">
        {ranking.pontosPorTreino} pontos por treino com presença · {mesAno(`${ranking.mes}-01`)}
      </p>
      <ol className="mt-3 space-y-2">
        {ranking.lideres.slice(0, 5).map((item) => (
          <li key={`${item.pos}-${item.nome}`} className={cn('flex items-center gap-2.5 rounded-xl p-2', item.voce ? 'bg-brand-50 ring-1 ring-brand-200' : 'bg-ink-50/60')}>
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-[10px] font-bold text-ink-700 shadow-sm tabular">{item.pos}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[12px] font-medium text-ink-800">
                {item.nome}
                {item.voce ? <span className="text-brand-700"> (você)</span> : null}
              </p>
              <p className="text-[10px] text-ink-400">
                {item.modalidade} · {item.sequencia} seguidas
              </p>
            </div>
            <span className="text-[11px] font-bold text-ink-800 tabular">{item.pontos}</span>
          </li>
        ))}
        {!ranking.lideres.length ? <li className="text-[11px] text-ink-400">Ninguém pontuou neste mês ainda.</li> : null}
      </ol>
      {ranking.voce && ranking.voce.pos > 5 ? (
        <p className="mt-3 text-[11px] text-ink-500">
          Sua posição: <strong>{ranking.voce.pos}º</strong> com {ranking.voce.pontos} pontos.
        </p>
      ) : null}
    </Card>
  )
}
