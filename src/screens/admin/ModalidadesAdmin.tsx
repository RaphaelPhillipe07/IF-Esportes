import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, Plus, Search, Settings2, ShieldCheck, Users } from 'lucide-react'
import { recarregarCatalogo, useModalidades } from '@/data/catalogo'
import { ApiError, apiHabilitada, catalogoApi, inscricoesApi, type DiaSemana, type InscricaoApi } from '@/lib/api'
import { cn } from '@/lib/cn'
import { pct } from '@/lib/format'
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
  PageHeader,
  Progress,
  Select,
  StatCard,
  Switch,
} from '@/components/ui'
import { SportIcon } from '@/components/Brand'
import { StatusBadge } from '@/components/cards'

/** Combinações de dias oferecidas no formulário de nova turma. */
const opcoesDias: { label: string; dias: DiaSemana[] }[] = [
  { label: 'Terça e quinta', dias: ['TER', 'QUI'] },
  { label: 'Segunda e quarta', dias: ['SEG', 'QUA'] },
  { label: 'Segunda, quarta e sexta', dias: ['SEG', 'QUA', 'SEX'] },
  { label: 'Sexta', dias: ['SEX'] },
  { label: 'Sábado', dias: ['SAB'] },
]

export function ModalidadesAdmin() {
  const { modalidades, carregando } = useModalidades()
  const [selecionada, setSelecionada] = useState('natacao')
  const [inscricoesAbertas, setInscricoesAbertas] = useState(true)
  const [pendentes, setPendentes] = useState<InscricaoApi[]>([])
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)

  const carregarPendentes = useCallback(async () => {
    if (!apiHabilitada) return
    try {
      setPendentes((await inscricoesApi.pendentes()).inscricoes)
    } catch {
      setPendentes([])
    }
  }, [])

  useEffect(() => {
    void carregarPendentes()
  }, [carregarPendentes])

  if (carregando || !modalidades.length) {
    return <Card className="p-8 text-center text-[13px] text-ink-400">Carregando modalidades…</Card>
  }

  const modalidade = modalidades.find((item) => item.slug === selecionada) ?? modalidades[0]
  const pendentesDaModalidade = pendentes.filter((item) => item.modalidade.slug === modalidade.slug)

  async function homologar(inscricao: InscricaoApi) {
    try {
      await inscricoesApi.homologar(inscricao.id)
      setMensagem({ tom: 'success', texto: `Inscrição ${inscricao.protocolo} homologada.` })
      await carregarPendentes()
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível homologar.' })
    }
  }
  const totalVagas = modalidades.reduce((total, item) => total + item.vagas, 0)
  const totalInscritos = modalidades.reduce((total, item) => total + item.inscritos, 0)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administração"
        title="Modalidades e turmas"
        description="Cadastre modalidades, abra e feche turmas, ajuste a capacidade de vagas e acompanhe a ocupação de cada horário."
        actions={
          <Button size="md" icon={Plus}>
            Nova modalidade
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Users} label="Modalidades ativas" value={modalidades.length} tone="green" hint="9 esportes no campus" />
        <StatCard icon={Settings2} label="Turmas abertas" value={modalidades.reduce((total, item) => total + item.turmas.length, 0)} tone="lime" hint="Inclui turmas em fila de espera" />
        <StatCard icon={Users} label="Vagas ofertadas" value={totalVagas} tone="blue" hint="Capacidade total do semestre" />
        <StatCard icon={Users} label="Ocupação média" value={`${pct(totalInscritos, totalVagas)}%`} tone="amber" hint={`${totalInscritos} inscritos`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card className="overflow-hidden">
            <div className="flex flex-col gap-3 border-b border-ink-100 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="eyebrow">Catálogo</p>
                <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Todas as modalidades</h2>
              </div>
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-ink-400" aria-hidden />
                <Input placeholder="Buscar modalidade" className="h-9 w-52 text-[12px]" />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-ink-200 bg-ink-50/60 text-[10px] uppercase tracking-wider text-ink-400">
                    <th className="px-5 py-2.5 font-semibold">Modalidade</th>
                    <th className="px-3 py-2.5 font-semibold">Local</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Turmas</th>
                    <th className="px-3 py-2.5 font-semibold">Ocupação</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-5 py-2.5 text-right font-semibold">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {modalidades.map((item) => {
                    const ativa = item.slug === selecionada
                    return (
                      <tr
                        key={item.slug}
                        className={cn('border-b border-ink-100 last:border-0', ativa && 'bg-brand-50/40')}
                      >
                        <td className="px-5 py-3">
                          <button type="button" onClick={() => setSelecionada(item.slug)} className="flex items-center gap-2.5 text-left">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                              <SportIcon sport={item.sport} className="h-4 w-4" />
                            </span>
                            <span>
                              <span className="block text-[12px] font-medium text-ink-900">{item.nome}</span>
                              <span className="block text-[10px] text-ink-400">{item.categoria}</span>
                            </span>
                          </button>
                        </td>
                        <td className="px-3 py-3 text-[11px] text-ink-500">{item.local}</td>
                        <td className="px-3 py-3 text-center text-[12px] text-ink-500 tabular">{item.turmas.length}</td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <Progress
                              value={pct(item.inscritos, item.vagas)}
                              tone={item.status === 'lotada' ? 'red' : item.status === 'ultimas' ? 'amber' : 'brand'}
                              size="sm"
                              className="w-20"
                            />
                            <span className="text-[10px] text-ink-400 tabular">
                              {item.inscritos}/{item.vagas}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <StatusBadge status={item.status} />
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelecionada(item.slug)}
                            className="text-[11px] font-semibold text-brand-700 hover:text-brand-900"
                          >
                            Gerenciar
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <SportIcon sport={modalidade.sport} className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">{modalidade.nome}</h2>
                  <p className="text-[11px] text-ink-400">
                    {modalidade.local} · {modalidade.instrutor}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={inscricoesAbertas}
                  onChange={setInscricoesAbertas}
                  label="Inscrições abertas"
                  id="inscricoes-abertas"
                />
                <Button variant="secondary" size="sm" icon={Plus}>
                  Nova turma
                </Button>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {modalidade.turmas.map((turma) => (
                <div key={turma.id} className="flex flex-col gap-2 rounded-xl border border-ink-200/80 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-[12px] font-semibold text-ink-900">{turma.nome}</p>
                      <StatusBadge status={turma.status} />
                    </div>
                    <p className="mt-0.5 text-[11px] text-ink-400">
                      {turma.dias} · {turma.horario} · {turma.local}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 sm:w-56">
                    <Progress
                      value={pct(turma.inscritos, turma.vagas)}
                      tone={turma.status === 'lotada' ? 'red' : turma.status === 'ultimas' ? 'amber' : 'brand'}
                      size="sm"
                      className="flex-1"
                    />
                    <span className="text-[10px] text-ink-400 tabular">
                      {turma.inscritos}/{turma.vagas}
                    </span>
                    <button type="button" className="text-[11px] font-semibold text-brand-700 hover:text-brand-900">
                      Editar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <aside className="space-y-4">
          <NovaTurma key={modalidade.slug} slug={modalidade.slug} nome={modalidade.nome} localPadrao={modalidade.local} />

          {apiHabilitada ? (
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-[15px] font-bold text-ink-950">Homologar inscrições</h2>
                <Badge tone="blue">{pendentesDaModalidade.length} pendentes</Badge>
              </div>
              {mensagem ? (
                <Alert
                  tone={mensagem.tom}
                  icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle}
                  className="mt-3"
                  title={mensagem.texto}
                />
              ) : null}
              <ul className="mt-3 space-y-2">
                {pendentesDaModalidade.length ? (
                  pendentesDaModalidade.map((inscricao) => (
                    <li key={inscricao.id} className="flex items-center justify-between gap-2 rounded-xl border border-ink-200/80 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold text-ink-900">{inscricao.aluno?.nome}</p>
                        <p className="truncate text-[10px] text-ink-400">
                          {inscricao.turma.nome} · {inscricao.protocolo}
                          {inscricao.prazoConfirmacao ? ' · aguardando confirmação do aluno' : ''}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={Boolean(inscricao.prazoConfirmacao)}
                        onClick={() => homologar(inscricao)}
                      >
                        Homologar
                      </Button>
                    </li>
                  ))
                ) : (
                  <li className="text-[11px] text-ink-400">Nenhuma inscrição pendente nesta modalidade.</li>
                )}
              </ul>
            </Card>
          ) : null}

          <Card className="p-5">
            <h2 className="font-display text-[15px] font-bold text-ink-950">Regras aplicadas</h2>
            <ul className="mt-3 space-y-2.5 text-[11px] leading-relaxed text-ink-500">
              <li>• Limite de vagas e fila de espera automática (RN-01).</li>
              <li>• Bloqueio de conflito de dia e horário (RN-02).</li>
              <li>• Atualização em tempo real após homologação (RN-06).</li>
            </ul>
          </Card>

          <div className="rounded-2xl border border-dashed border-ink-200 bg-white/60 p-4">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-700">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-600" aria-hidden /> Auditoria de alterações
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-ink-400">
              Mudanças de vagas e horários são registradas com usuário, data e IP. Consulte em Relatórios e auditoria.
            </p>
            <a href="/admin/relatorios#auditoria" className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-700 hover:text-brand-900">
              Ver auditoria <ArrowRight className="h-3 w-3" aria-hidden />
            </a>
          </div>
        </aside>
      </div>
    </div>
  )
}

/**
 * Cadastro de turma (somente ADMIN). No modo integrado envia para
 * POST /api/modalidades/:slug/turmas; as validações (horário, capacidade,
 * conflito de espaço) são feitas pela API e voltam por campo.
 */
function NovaTurma({ slug, nome, localPadrao }: { slug: string; nome: string; localPadrao: string }) {
  const [enviando, setEnviando] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [resultado, setResultado] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)

  async function criar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!apiHabilitada) return
    const formulario = event.currentTarget
    const form = new FormData(formulario)
    const campo = (chave: string) => String(form.get(chave) ?? '')
    setEnviando(true)
    setErros({})
    setResultado(null)
    try {
      const { turma } = await catalogoApi.criarTurma(slug, {
        nome: campo('nome'),
        local: campo('local'),
        dias: opcoesDias[Number(campo('dias'))].dias,
        horaInicio: campo('horaInicio'),
        horaFim: campo('horaFim'),
        capacidade: Number(campo('capacidade')),
      })
      setResultado({ tom: 'success', texto: `${turma.nome} criada: ${turma.diasTexto}, ${turma.horarioTexto}.` })
      formulario.reset()
      void recarregarCatalogo()
    } catch (falha) {
      if (!(falha instanceof ApiError)) throw falha
      setErros(Object.fromEntries(Object.keys(falha.campos).map((chave) => [chave, falha.campo(chave) ?? ''])))
      setResultado({ tom: 'danger', texto: falha.message })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-[15px] font-bold text-ink-950">Nova turma</h2>
        <Badge tone="outline">{nome}</Badge>
      </div>
      <form className="mt-4 space-y-3" onSubmit={criar} noValidate={apiHabilitada}>
        {resultado ? (
          <Alert
            tone={resultado.tom}
            icon={resultado.tom === 'success' ? CheckCircle2 : AlertTriangle}
            title={resultado.texto}
          />
        ) : null}
        <Input label="Nome da turma" name="nome" placeholder="Ex.: Turma D" error={erros.nome} required />
        <Select label="Dias da semana" name="dias" defaultValue="0">
          {opcoesDias.map((opcao, indice) => (
            <option key={opcao.label} value={indice}>
              {opcao.label}
            </option>
          ))}
        </Select>
        <div className="grid grid-cols-2 gap-2">
          <Input label="Início" name="horaInicio" type="time" defaultValue="18:00" error={erros.horaInicio} />
          <Input label="Término" name="horaFim" type="time" defaultValue="19:00" error={erros.horaFim} />
        </div>
        <Input label="Vagas" name="capacidade" type="number" defaultValue="20" min={1} error={erros.capacidade} />
        <Input label="Local" name="local" defaultValue={localPadrao} error={erros.local} />
        <Button type="submit" size="md" className="w-full justify-center" disabled={enviando}>
          {enviando ? 'Criando…' : 'Criar turma'}
        </Button>
      </form>
    </Card>
  )
}
