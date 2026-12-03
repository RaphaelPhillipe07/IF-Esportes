import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUpRight,
  ClipboardCheck,
  ListChecks,
  MessagesSquare,
  ShieldCheck,
  X,
} from 'lucide-react'
import { Badge } from '@/components/ui'
import { Logo } from '@/components/Brand'
import { ThemeToggle } from '@/components/ThemeToggle'
import { asset } from '@/lib/assets'
import {
  entrevistasDaTela,
  grupos,
  relatoEntrevista,
  requisitos,
  resumoRf,
  rfAprovados,
  rfCobertos,
  rfSugeridos,
  telasDoRequisito,
  titulosRf,
  validacoesDaTela,
  wireframes,
  type Tela,
} from '@/data/rastreabilidade'

function TelaCard({ tela, destacada }: { tela: Tela; destacada: boolean }) {
  const entrevistas = entrevistasDaTela(tela)
  const validacoes = validacoesDaTela(tela)
  const gruposRf = resumoRf(tela.rf)

  return (
    <Link
      to={tela.path}
      id={`tela-${tela.n}`}
      className={`group flex scroll-mt-6 flex-col rounded-2xl border p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift ${
        destacada ? 'border-brand-300 bg-brand-50/40 ring-2 ring-brand-400' : 'border-ink-200/80 bg-white'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-display text-2xl font-extrabold text-ink-100 tabular">{tela.n}</span>
        <span className="flex flex-wrap justify-end gap-1">
          {gruposRf.map((codigo) => (
            <span key={codigo} className="rounded-full border border-ink-200 bg-white px-2 py-0.5 text-[9px] font-semibold text-ink-500">
              {codigo}
            </span>
          ))}
        </span>
      </div>
      <h3 className="mt-2 font-display text-[15px] font-bold leading-snug tracking-tight text-ink-950 group-hover:text-brand-800">
        {tela.titulo}
      </h3>
      <p className="mt-1 line-clamp-2 flex-1 text-[11px] leading-relaxed text-ink-500">{tela.desc}</p>

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-medium text-ink-500">
        <span className="inline-flex items-center gap-1" title="Requisitos funcionais atendidos por esta tela">
          <ListChecks className="h-3.5 w-3.5 text-brand-600" aria-hidden />
          {tela.rf.length} requisito{tela.rf.length === 1 ? '' : 's'}
        </span>
        <span className="inline-flex items-center gap-1" title="Perguntas de entrevista que informaram esta tela">
          <MessagesSquare className="h-3.5 w-3.5 text-amber-600" aria-hidden />
          {entrevistas.length} entrevista{entrevistas.length === 1 ? '' : 's'}
        </span>
        <span className="inline-flex items-center gap-1" title="Tarefas de validação que cobrem esta tela">
          <ClipboardCheck className="h-3.5 w-3.5 text-green-700" aria-hidden />
          {validacoes.length} validaç{validacoes.length === 1 ? 'ão' : 'ões'}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-ink-100 pt-2.5">
        <code className="max-w-[70%] truncate text-[10px] text-ink-400">{tela.path}</code>
        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-brand-700">
          Abrir <ArrowUpRight className="h-3 w-3" aria-hidden />
        </span>
      </div>
    </Link>
  )
}

export function Galeria() {
  const totalTelas = grupos.reduce((total, grupo) => total + grupo.telas.length, 0)
  const [selecionado, setSelecionado] = useState<string | null>(null)
  const alvoScroll = useRef<string | null>(null)

  const gruposRf = useMemo(() => {
    const mapa = new Map<string, typeof rfAprovados>()
    for (const requisito of rfAprovados) {
      const lista = mapa.get(requisito.grupo) ?? []
      lista.push(requisito)
      mapa.set(requisito.grupo, lista)
    }
    return [...mapa.entries()]
  }, [])

  const rnRequisitos = requisitos.filter((requisito) => requisito.tipo === 'RN')
  const rnfRequisitos = requisitos.filter((requisito) => requisito.tipo === 'RNF')

  function selecionar(codigo: string) {
    const proximo = selecionado === codigo ? null : codigo
    setSelecionado(proximo)
    alvoScroll.current = proximo
  }

  // Rola até o card da primeira tela que atende o requisito clicado.
  // O efeito roda depois do commit, então o banner de destaque já entrou no layout.
  useEffect(() => {
    const codigo = alvoScroll.current
    if (!codigo) return
    alvoScroll.current = null

    const primeiraTela = telasDoRequisito(codigo)[0]
    const elemento =
      (primeiraTela ? document.getElementById(`tela-${primeiraTela.n}`) : null) ??
      document.getElementById('telas')
    elemento?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [selecionado])

  const requisitoAtivo = selecionado ? rfAprovados.find((requisito) => requisito.codigo === selecionado) : null

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-ink-200/80 bg-white">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Badge tone="green">{totalTelas} telas</Badge>
            <Badge tone="outline">{wireframes.length} wireframes</Badge>
            <Link
              to="/"
              className="ml-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-500 hover:text-brand-700"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Voltar ao site
            </Link>
          </div>
        </div>
      </header>

      <section className="border-b border-ink-200/60 bg-white">
        <div className="container-page py-10 md:py-14">
          <p className="eyebrow">Atividade 2 · Protótipo e wireframe</p>
          <h1 className="mt-2 max-w-3xl text-balance font-display text-4xl font-extrabold leading-tight tracking-tight text-ink-950 md:text-5xl">
            Galeria do protótipo
          </h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-500">
            Navegue pelas {totalTelas} telas de alta fidelidade e pelos {wireframes.length} wireframes de baixa
            fidelidade. Cada tela cobre um ou mais requisitos funcionais do TAP e foi construída para validação com a
            coordenação, as atléticas e os alunos-atletas.
          </p>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-ink-700">
            <strong>A entrega das telas é feita aqui, nesta galeria, dentro do próprio app.</strong> Cada card abre a
            tela real e navegável e mostra as evidências de rastreabilidade — requisitos atendidos, entrevistas que a
            informaram e tarefas de validação que a cobrem.
          </p>
          <div className="mt-5 flex flex-wrap gap-2 text-[11px] text-ink-500">
            <span className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1">Desktop e mobile responsivos</span>
            <span className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1">WCAG 2.1 AA</span>
            <span className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1">Design tokens</span>
            <span className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1">
              {rfCobertos.length}/{rfAprovados.length} RF atendidos
            </span>
            <span className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1">Entrega feita nesta galeria</span>
          </div>
        </div>
      </section>

      <main className="container-page space-y-12 py-10">
        <div id="telas" className="space-y-12 scroll-mt-24">
          {selecionado && requisitoAtivo && (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-brand-300 bg-brand-50 px-4 py-3">
              <div className="flex-1 text-[12px] text-ink-700">
                <strong className="font-semibold text-brand-800">{requisitoAtivo.codigo}</strong> · {requisitoAtivo.titulo}
                {' — destacando '}
                {telasDoRequisito(requisitoAtivo.codigo).length} tela
                {telasDoRequisito(requisitoAtivo.codigo).length === 1 ? '' : 's'} que{' '}
                {telasDoRequisito(requisitoAtivo.codigo).length === 1 ? 'atende' : 'atendem'}
              </div>
              <button
                type="button"
                onClick={() => setSelecionado(null)}
                className="inline-flex items-center gap-1 rounded-full border border-brand-300 bg-white px-3 py-1 text-[11px] font-semibold text-brand-800 hover:bg-brand-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden /> Limpar seleção
              </button>
            </div>
          )}

          {grupos.map((grupo) => (
            <section key={grupo.titulo}>
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <grupo.icon className="h-5 w-5" aria-hidden />
                </span>
                <div>
                  <h2 className="font-display text-xl font-bold tracking-tight text-ink-950">{grupo.titulo}</h2>
                  <p className="text-[12px] text-ink-400">{grupo.descricao}</p>
                </div>
              </div>

              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {grupo.telas.map((tela) => (
                  <TelaCard
                    key={tela.n}
                    tela={tela}
                    destacada={Boolean(selecionado && (tela.rf.includes(selecionado) || tela.rn.includes(selecionado)))}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>

        <section id="rastreabilidade" className="scroll-mt-24">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
              <ListChecks className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-ink-950">Matriz de rastreabilidade</h2>
              <p className="text-[12px] text-ink-400">
                Requisitos funcionais ↔ telas ↔ entrevistas ↔ validação. Clique num requisito para destacar os cards.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
            <Badge tone="green">{rfCobertos.length}/{rfAprovados.length} RF atendidos por tela</Badge>
            <Badge tone="outline">3 grupos de entrevista</Badge>
            <Badge tone="outline">6 tarefas de validação</Badge>
          </div>

          <div className="mt-5 space-y-6">
            {gruposRf.map(([grupo, itens]) => (
              <div key={grupo}>
                <h3 className="mb-2 text-[12px] font-bold uppercase tracking-wide text-ink-400">
                  {grupo} · {titulosRf[grupo] ?? ''}
                </h3>
                <ul className="space-y-2">
                  {itens.map((requisito) => {
                    const telas = telasDoRequisito(requisito.codigo)
                    const ativo = selecionado === requisito.codigo
                    return (
                      <li key={requisito.codigo}>
                        <button
                          type="button"
                          onClick={() => selecionar(requisito.codigo)}
                          aria-pressed={ativo}
                          className={`w-full rounded-xl border px-4 py-3 text-left transition-colors ${
                            ativo ? 'border-brand-400 bg-brand-50' : 'border-ink-200/80 bg-white hover:border-brand-300'
                          }`}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <code className="text-[11px] font-bold text-ink-900">{requisito.codigo}</code>
                            {requisito.prioridade && (
                              <Badge tone={requisito.prioridade === 'M' ? 'green' : requisito.prioridade === 'S' ? 'blue' : 'gray'}>
                                {requisito.prioridade}
                              </Badge>
                            )}
                            <span className="text-[13px] font-semibold text-ink-900">{requisito.titulo}</span>
                            {telas.length > 0 ? (
                              <Badge tone="green" className="ml-auto">
                                {telas.length} tela{telas.length === 1 ? '' : 's'}
                              </Badge>
                            ) : (
                              <Badge tone="gray" className="ml-auto">
                                sem tela
                              </Badge>
                            )}
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-ink-500">{requisito.criterio}</p>
                          {telas.length > 0 && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {telas.map((tela) => (
                                <span
                                  key={tela.n}
                                  className="rounded-md border border-ink-200 bg-ink-50 px-1.5 py-0.5 text-[10px] font-semibold tabular text-ink-600"
                                >
                                  {tela.n}
                                </span>
                              ))}
                            </div>
                          )}
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))}
          </div>

          {rfSugeridos.length > 0 && (
            <p className="mt-4 text-[11px] text-ink-400">
              Requisitos sugeridos para a próxima revisão do TAP (sem tela neste protótipo):{' '}
              {rfSugeridos.map((requisito) => requisito.codigo).join(', ')}.
            </p>
          )}

          <div className="mt-8 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-ink-200 bg-white p-5">
              <h3 className="text-[12px] font-bold uppercase tracking-wide text-ink-400">Regras de negócio (RN)</h3>
              <ul className="mt-3 space-y-2">
                {rnRequisitos.map((requisito) => {
                  const telas = telasDoRequisito(requisito.codigo)
                  return (
                    <li key={requisito.codigo} className="text-[12px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="font-bold text-ink-900">{requisito.codigo}</code>
                        <span className="font-medium text-ink-700">{requisito.titulo}</span>
                        {requisito.sugerido && <Badge tone="gray">sugerida</Badge>}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] text-ink-500">
                        <span>Telas:</span>
                        {telas.length > 0 ? (
                          telas.map((tela) => (
                            <span key={tela.n} className="rounded border border-ink-200 bg-ink-50 px-1 text-[10px] tabular">
                              {tela.n}
                            </span>
                          ))
                        ) : (
                          <span>—</span>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="rounded-2xl border border-ink-200 bg-white p-5">
              <h3 className="text-[12px] font-bold uppercase tracking-wide text-ink-400">Requisitos não funcionais (RNF)</h3>
              <ul className="mt-3 space-y-2">
                {rnfRequisitos.map((requisito) => (
                  <li key={requisito.codigo} className="text-[12px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="font-bold text-ink-900">{requisito.codigo}</code>
                      <span className="font-medium text-ink-700">{requisito.titulo}</span>
                      {requisito.sugerido && <Badge tone="gray">sugerido</Badge>}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-ink-500">{requisito.criterio}</p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
              <ShieldCheck className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-ink-950">Wireframes de baixa fidelidade</h2>
              <p className="text-[12px] text-ink-400">
                Estrutura, hierarquia e navegação das 8 telas principais, em SVG disponíveis para consulta nesta
                galeria.
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {wireframes.map((wireframe) => (
              <a
                key={wireframe.n}
                href={asset(`/wireframes/${wireframe.arquivo}`)}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center justify-between gap-3 rounded-xl border border-ink-200/80 bg-white p-4 shadow-card transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lift"
              >
                <div className="flex items-center gap-3">
                  <span className="font-display text-lg font-extrabold text-ink-200 tabular">{wireframe.n}</span>
                  <span className="text-[12px] font-semibold text-ink-900 group-hover:text-brand-800">{wireframe.titulo}</span>
                </div>
                <ArrowUpRight className="h-4 w-4 text-ink-300 group-hover:text-brand-700" aria-hidden />
              </a>
            ))}
          </div>
        </section>

        <section id="relato" className="scroll-mt-24">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-ink-100 text-ink-600">
              <MessagesSquare className="h-5 w-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-ink-950">Relato da entrevista</h2>
              <p className="text-[12px] text-ink-400">
                A presidente da Atlética Overclock comenta as dores que originaram os novos requisitos.
              </p>
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-2xl border border-ink-200 bg-white">
            <div className="relative bg-brand-950 p-6 text-white">
              <div className="bg-dots absolute inset-0 opacity-25" />
              <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center">
                <img
                  src={asset(relatoEntrevista.avatar)}
                  alt={relatoEntrevista.nome}
                  className="h-16 w-16 shrink-0 rounded-full bg-white/10 ring-2 ring-white/20"
                />
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold leading-tight">{relatoEntrevista.nome}</p>
                  <p className="text-[12px] text-white/70">{relatoEntrevista.papel}</p>
                  <p className="text-[11px] text-white/45">{relatoEntrevista.contexto}</p>
                </div>
              </div>
              <p className="relative mt-4 text-[13px] leading-relaxed text-white/80">{relatoEntrevista.resumo}</p>
              <div className="relative mt-4 flex flex-wrap gap-2">
                {relatoEntrevista.prioridades.map((prioridade) => (
                  <span key={prioridade} className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] text-white/70">
                    {prioridade}
                  </span>
                ))}
              </div>
            </div>
            <div className="divide-y divide-ink-100">
              {relatoEntrevista.depoimentos.map((depoimento) => (
                <figure key={depoimento.contexto} className="p-5">
                  <blockquote className="text-[14px] leading-relaxed text-ink-800">“{depoimento.quote}”</blockquote>
                  <figcaption className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] font-semibold text-ink-500">{depoimento.contexto}</span>
                    {depoimento.requisitos.map((codigo) => (
                      <span key={codigo} className="rounded-full border border-ink-200 bg-ink-50 px-2 py-0.5 text-[10px] font-semibold text-ink-600">
                        {codigo}
                      </span>
                    ))}
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-ink-200 bg-white p-5">
          <div className="grid gap-4 md:grid-cols-3">
            <div>
              <p className="eyebrow">Como revisar</p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-500">
                Percorra os fluxos do aluno, da atlética e da coordenação. Use a galeria para abrir cada tela e o menu
                lateral para navegar entre as áreas.
              </p>
            </div>
            <div>
              <p className="eyebrow">Rastreabilidade</p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-500">
                Cada card liga a tela aos requisitos, entrevistas e validações; a matriz acima reúne a mesma informação
                na direção requisito → telas.
              </p>
            </div>
            <div>
              <p className="eyebrow">Equipe colaboradora do projeto</p>
              <p className="mt-1.5 text-[12px] leading-relaxed text-ink-500">
                Projeto Integrador em Sistemas de Informação · IFAL Campus Maceió.
              </p>
              <ul className="mt-3 space-y-1.5">
                {['Carlos Roque', 'Raphael Silverio', 'Thomas Pinheiro', 'Maryane Santos', 'Bruno Lima'].map((nome) => (
                  <li key={nome} className="flex items-center gap-2 text-[12px] font-medium text-ink-700">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500" aria-hidden />
                    {nome}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-ink-200/70 bg-white">
        <div className="container-page flex flex-col gap-2 py-6 text-[11px] text-ink-400 sm:flex-row sm:items-center sm:justify-between">
          <p>IF Esportes · Protótipo acadêmico do Projeto Integrador em Sistemas de Informação · IFAL Campus Maceió.</p>
          <p>{totalTelas} telas · {wireframes.length} wireframes · 2026.2</p>
        </div>
      </footer>
    </div>
  )
}
