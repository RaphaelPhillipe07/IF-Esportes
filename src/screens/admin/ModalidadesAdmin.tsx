import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, Plus, Search, Settings2, ShieldCheck, Users, X } from 'lucide-react'
import { recarregarCatalogo, useModalidades } from '@/data/catalogo'
import {
  ApiError,
  apiHabilitada,
  catalogoApi,
  inscricoesApi,
  type CategoriaModalidadeApi,
  type DiaSemana,
  type InscricaoApi,
} from '@/lib/api'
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
import type { Turma } from '@/data/types'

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
  const [busca, setBusca] = useState('')
  const [criandoModalidade, setCriandoModalidade] = useState(false)
  // No protótipo a chave "Inscrições abertas" só muda o estado local.
  const [abertasPrototipo, setAbertasPrototipo] = useState<Record<string, boolean>>({})
  const [salvandoChave, setSalvandoChave] = useState(false)
  const [avisoChave, setAvisoChave] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)
  const [pendentes, setPendentes] = useState<InscricaoApi[]>([])
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)
  const [editando, setEditando] = useState<string | null>(null)
  const [avisoTurma, setAvisoTurma] = useState<string | null>(null)

  function selecionar(slug: string) {
    setSelecionada(slug)
    setEditando(null)
    setAvisoTurma(null)
    setAvisoChave(null)
  }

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
  const inscricoesAbertas = apiHabilitada ? modalidade.inscricoesAbertas ?? true : abertasPrototipo[modalidade.slug] ?? true
  const termo = busca.trim().toLowerCase()
  const visiveis = termo
    ? modalidades.filter((item) => [item.nome, item.categoria, item.local].some((campo) => campo.toLowerCase().includes(termo)))
    : modalidades

  /** Chave "Inscrições abertas": fechada, a API recusa novas inscrições na modalidade. */
  async function alternarInscricoes(abrir: boolean) {
    if (!apiHabilitada) {
      setAbertasPrototipo((atual) => ({ ...atual, [modalidade.slug]: abrir }))
      return
    }
    setSalvandoChave(true)
    setAvisoChave(null)
    try {
      await catalogoApi.atualizarModalidade(modalidade.slug, { inscricoesAbertas: abrir })
      await recarregarCatalogo()
      setAvisoChave({
        tom: 'success',
        texto: abrir
          ? `Inscrições de ${modalidade.nome} abertas.`
          : `Inscrições de ${modalidade.nome} encerradas. Quem já está inscrito ou na fila não é afetado.`,
      })
    } catch (falha) {
      setAvisoChave({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível alterar as inscrições.' })
    } finally {
      setSalvandoChave(false)
    }
  }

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
          <Button size="md" icon={Plus} onClick={() => setCriandoModalidade(true)} aria-expanded={criandoModalidade}>
            Nova modalidade
          </Button>
        }
      />

      {criandoModalidade ? (
        <NovaModalidade
          onFechar={() => setCriandoModalidade(false)}
          onCriada={(slug) => {
            setCriandoModalidade(false)
            setBusca('')
            selecionar(slug)
          }}
        />
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={Users} label="Modalidades ativas" value={modalidades.length} tone="green" hint="Catálogo do semestre" />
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
                <Input
                  placeholder="Buscar modalidade"
                  aria-label="Buscar modalidade por nome, categoria ou local"
                  type="search"
                  value={busca}
                  onChange={(event) => setBusca(event.target.value)}
                  className="h-9 w-52 text-[12px]"
                />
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
                  {!visiveis.length ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-6 text-center text-[12px] text-ink-400">
                        Nenhuma modalidade encontrada para “{busca}”.
                      </td>
                    </tr>
                  ) : null}
                  {visiveis.map((item) => {
                    const ativa = item.slug === selecionada
                    return (
                      <tr
                        key={item.slug}
                        className={cn('border-b border-ink-100 last:border-0', ativa && 'bg-brand-50/40')}
                      >
                        <td className="px-5 py-3">
                          <button type="button" onClick={() => selecionar(item.slug)} className="flex items-center gap-2.5 text-left">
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
                            onClick={() => selecionar(item.slug)}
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
                  onChange={(valor) => {
                    if (!salvandoChave) void alternarInscricoes(valor)
                  }}
                  label={salvandoChave ? 'Salvando…' : 'Inscrições abertas'}
                  id="inscricoes-abertas"
                />
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Plus}
                  onClick={() => document.getElementById('nova-turma-nome')?.focus()}
                >
                  Nova turma
                </Button>
              </div>
            </div>

            {avisoChave ? (
              <Alert
                tone={avisoChave.tom}
                icon={avisoChave.tom === 'success' ? CheckCircle2 : AlertTriangle}
                className="mt-4"
                title={avisoChave.texto}
              />
            ) : null}
            {avisoTurma ? <Alert tone="success" icon={CheckCircle2} className="mt-4" title={avisoTurma} /> : null}
            {!modalidade.turmas.length ? (
              <p className="mt-4 text-[12px] text-ink-400">Nenhuma turma ainda. Use o formulário “Nova turma” ao lado.</p>
            ) : null}

            <div className="mt-4 space-y-2.5">
              {modalidade.turmas.map((turma) =>
                editando === turma.id ? (
                  <EditarTurma
                    key={turma.id}
                    turma={turma}
                    onCancelar={() => setEditando(null)}
                    onSalvo={(texto) => {
                      setEditando(null)
                      setAvisoTurma(texto)
                    }}
                  />
                ) : (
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
                    <button
                      type="button"
                      onClick={() => {
                        setEditando(turma.id)
                        setAvisoTurma(null)
                      }}
                      aria-label={`Editar ${turma.nome}`}
                      className="text-[11px] font-semibold text-brand-700 hover:text-brand-900"
                    >
                      Editar
                    </button>
                  </div>
                </div>
                ),
              )}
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
        <Input id="nova-turma-nome" label="Nome da turma" name="nome" placeholder="Ex.: Turma D" error={erros.nome} required />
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

const diasDaSemana: { valor: DiaSemana; curto: string; nome: string }[] = [
  { valor: 'SEG', curto: 'Seg', nome: 'segunda' },
  { valor: 'TER', curto: 'Ter', nome: 'terça' },
  { valor: 'QUA', curto: 'Qua', nome: 'quarta' },
  { valor: 'QUI', curto: 'Qui', nome: 'quinta' },
  { valor: 'SEX', curto: 'Sex', nome: 'sexta' },
  { valor: 'SAB', curto: 'Sáb', nome: 'sábado' },
  { valor: 'DOM', curto: 'Dom', nome: 'domingo' },
]

/**
 * Valores iniciais do formulário de edição. No modo integrado vêm de
 * `turma.agenda`; no protótipo são deduzidos dos textos do mock
 * ("Terça e quinta", "07h00 – 08h00").
 */
function agendaDaTurma(turma: Turma) {
  if (turma.agenda) return turma.agenda
  const texto = turma.dias.toLowerCase()
  const [horaInicio = '18:00', horaFim = '19:00'] = (turma.horario.match(/\d{2}h\d{2}/g) ?? []).map((hora) => hora.replace('h', ':'))
  return { dias: diasDaSemana.filter((dia) => texto.includes(dia.nome)).map((dia) => dia.valor), horaInicio, horaFim }
}

/**
 * Edição de turma (somente ADMIN). No modo integrado envia só os campos
 * alterados para PATCH /api/turmas/:id; a API refaz as validações (horário,
 * vagas >= ocupadas, conflito de espaço) e devolve os erros por campo.
 * Aumentar as vagas promove a fila automaticamente (RN-01).
 */
function EditarTurma({ turma, onCancelar, onSalvo }: { turma: Turma; onCancelar: () => void; onSalvo: (texto: string) => void }) {
  const agenda = agendaDaTurma(turma)
  const [dias, setDias] = useState<DiaSemana[]>(agenda.dias)
  const [enviando, setEnviando] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [falhaGeral, setFalhaGeral] = useState<string | null>(null)
  const prefixo = `editar-${turma.id}`

  function alternarDia(dia: DiaSemana) {
    setDias((atuais) => (atuais.includes(dia) ? atuais.filter((item) => item !== dia) : [...atuais, dia]))
  }

  async function salvar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!apiHabilitada || !turma.apiId) return
    const form = new FormData(event.currentTarget)
    const campo = (chave: string) => String(form.get(chave) ?? '').trim()
    const novo = {
      nome: campo('nome'),
      local: campo('local'),
      horaInicio: campo('horaInicio'),
      horaFim: campo('horaFim'),
      capacidade: Number(campo('capacidade')),
    }
    const alterados: Parameters<typeof catalogoApi.atualizarTurma>[1] = {}
    if (novo.nome !== turma.nome) alterados.nome = novo.nome
    if (novo.local !== turma.local) alterados.local = novo.local
    if (novo.horaInicio !== agenda.horaInicio) alterados.horaInicio = novo.horaInicio
    if (novo.horaFim !== agenda.horaFim) alterados.horaFim = novo.horaFim
    if (novo.capacidade !== turma.vagas) alterados.capacidade = novo.capacidade
    if ([...dias].sort().join() !== [...agenda.dias].sort().join()) alterados.dias = dias
    if (!Object.keys(alterados).length) return onCancelar()

    setEnviando(true)
    setErros({})
    setFalhaGeral(null)
    try {
      const { turma: salva } = await catalogoApi.atualizarTurma(turma.apiId, alterados)
      await recarregarCatalogo()
      const promovidos = salva.ocupadas - turma.inscritos
      onSalvo(
        `${salva.nome} atualizada: ${salva.diasTexto}, ${salva.horarioTexto}, ${salva.capacidade} vagas.` +
          (promovidos > 0 ? ` ${promovidos} aluno(s) promovido(s) da fila.` : ''),
      )
    } catch (falha) {
      if (!(falha instanceof ApiError)) throw falha
      setErros(Object.fromEntries(Object.keys(falha.campos).map((chave) => [chave, falha.campo(chave) ?? ''])))
      setFalhaGeral(falha.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form
      onSubmit={salvar}
      noValidate={apiHabilitada}
      aria-label={`Editar ${turma.nome}`}
      className="space-y-3 rounded-xl border border-brand-200 bg-brand-50/30 p-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-semibold text-ink-900">Editando {turma.nome}</p>
        <span className="text-[10px] text-ink-400 tabular">
          {turma.inscritos} ocupadas{turma.fila ? ` · ${turma.fila} na fila` : ''}
        </span>
      </div>
      {falhaGeral ? <Alert tone="danger" icon={AlertTriangle} title={falhaGeral} /> : null}
      {!apiHabilitada ? <Alert tone="info" title="Protótipo: as alterações não são salvas." /> : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <Input id={`${prefixo}-nome`} label="Nome da turma" name="nome" defaultValue={turma.nome} error={erros.nome} />
        <Input id={`${prefixo}-local`} label="Local" name="local" defaultValue={turma.local} error={erros.local} />
      </div>
      <fieldset>
        <legend className="text-[13px] font-semibold text-ink-800">Dias da semana</legend>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {diasDaSemana.map((dia) => {
            const marcado = dias.includes(dia.valor)
            return (
              <label
                key={dia.valor}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] font-medium focus-within:ring-4 focus-within:ring-brand-500/20',
                  marcado ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-ink-200 bg-white text-ink-600',
                )}
              >
                <input
                  type="checkbox"
                  checked={marcado}
                  onChange={() => alternarDia(dia.valor)}
                  className="h-3.5 w-3.5 rounded border-ink-300 text-brand-700"
                />
                {dia.curto}
              </label>
            )
          })}
        </div>
        {erros.dias ? <p className="mt-1.5 text-[12px] font-medium text-danger">{erros.dias}</p> : null}
      </fieldset>
      <div className="grid grid-cols-3 gap-2">
        <Input id={`${prefixo}-inicio`} label="Início" name="horaInicio" type="time" defaultValue={agenda.horaInicio} error={erros.horaInicio} />
        <Input id={`${prefixo}-fim`} label="Término" name="horaFim" type="time" defaultValue={agenda.horaFim} error={erros.horaFim} />
        <Input
          id={`${prefixo}-vagas`}
          label="Vagas"
          name="capacidade"
          type="number"
          min={Math.max(1, turma.inscritos)}
          defaultValue={turma.vagas}
          error={erros.capacidade}
        />
      </div>
      <p className="text-[11px] text-ink-400">
        Não é possível deixar menos vagas que as já ocupadas; aumentar promove quem está na fila (RN-01). Toda mudança vai para a auditoria.
      </p>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancelar}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={enviando || !apiHabilitada}>
          {enviando ? 'Salvando…' : 'Salvar alterações'}
        </Button>
      </div>
    </form>
  )
}

const categorias: { valor: CategoriaModalidadeApi; rotulo: string }[] = [
  { valor: 'COLETIVA', rotulo: 'Coletiva' },
  { valor: 'INDIVIDUAL', rotulo: 'Individual' },
  { valor: 'AQUATICA', rotulo: 'Aquática' },
  { valor: 'COMBATE', rotulo: 'Combate' },
  { valor: 'MENTAL', rotulo: 'Mental' },
  { valor: 'PRAIA', rotulo: 'Praia' },
]

/**
 * Cadastro de modalidade (somente ADMIN). No modo integrado envia para
 * POST /api/modalidades; o slug sai do nome. A modalidade nasce sem turmas
 * e entra no catálogo público com a imagem padrão da categoria.
 */
function NovaModalidade({ onFechar, onCriada }: { onFechar: () => void; onCriada: (slug: string) => void }) {
  const [enviando, setEnviando] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [falhaGeral, setFalhaGeral] = useState<string | null>(null)

  async function criar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!apiHabilitada) return
    const form = new FormData(event.currentTarget)
    const campo = (chave: string) => String(form.get(chave) ?? '').trim()
    setEnviando(true)
    setErros({})
    setFalhaGeral(null)
    try {
      const { modalidade } = await catalogoApi.criarModalidade({
        nome: campo('nome'),
        categoria: campo('categoria') as CategoriaModalidadeApi,
        descricao: campo('descricao'),
        local: campo('local'),
        instrutor: campo('instrutor'),
      })
      await recarregarCatalogo()
      onCriada(modalidade.slug)
    } catch (falha) {
      if (!(falha instanceof ApiError)) throw falha
      setErros(Object.fromEntries(Object.keys(falha.campos).map((chave) => [chave, falha.campo(chave) ?? ''])))
      setFalhaGeral(falha.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Catálogo</p>
          <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Nova modalidade</h2>
        </div>
        <button
          type="button"
          onClick={onFechar}
          aria-label="Fechar cadastro de modalidade"
          className="rounded-lg p-1.5 text-ink-400 hover:bg-ink-50 hover:text-ink-700 focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={criar} noValidate={apiHabilitada}>
        {falhaGeral ? <Alert tone="danger" icon={AlertTriangle} className="md:col-span-2" title={falhaGeral} /> : null}
        {!apiHabilitada ? (
          <Alert tone="info" className="md:col-span-2" title="Protótipo: o cadastro não é salvo." />
        ) : null}
        <Input id="nova-modalidade-nome" label="Nome" name="nome" placeholder="Ex.: Tênis de mesa" error={erros.nome} autoFocus required />
        <Select id="nova-modalidade-categoria" label="Categoria" name="categoria" defaultValue="COLETIVA">
          {categorias.map((item) => (
            <option key={item.valor} value={item.valor}>
              {item.rotulo}
            </option>
          ))}
        </Select>
        <Input id="nova-modalidade-local" label="Local principal" name="local" placeholder="Ex.: Ginásio Poliesportivo" error={erros.local} required />
        <Input id="nova-modalidade-instrutor" label="Professor ou instrutor" name="instrutor" error={erros.instrutor} required />
        <label className="md:col-span-2" htmlFor="nova-modalidade-descricao">
          <span className="text-[13px] font-semibold text-ink-800">Descrição</span>
          <textarea
            id="nova-modalidade-descricao"
            name="descricao"
            rows={3}
            required
            className="mt-1.5 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-[13px] text-ink-900 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            placeholder="Como são os treinos, para quem é, nível exigido."
          />
          {erros.descricao ? <span className="mt-1 block text-[12px] font-medium text-danger">{erros.descricao}</span> : null}
        </label>
        <div className="flex justify-end gap-2 md:col-span-2">
          <Button type="button" variant="ghost" size="sm" onClick={onFechar}>
            Cancelar
          </Button>
          <Button type="submit" size="sm" disabled={enviando || !apiHabilitada}>
            {enviando ? 'Cadastrando…' : 'Cadastrar modalidade'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
