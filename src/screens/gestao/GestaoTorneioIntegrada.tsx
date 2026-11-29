import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { AlertTriangle, Check, CheckCircle2, ClipboardCheck, MapPin, Shuffle, Trophy, Users, X } from 'lucide-react'
import { recarregarTorneios, useTorneioDetalhe } from '@/data/torneios'
import { ApiError, equipesApi, torneiosApi, type EquipeApi, type PartidaApi, type TorneioDetalheApi } from '@/lib/api'
import { Alert, Badge, Breadcrumb, Button, Card, Input, PageHeader, Select, Switch, Tabs } from '@/components/ui'
import { Bracket } from '@/components/Bracket'
import { StatusBadge } from '@/components/cards'
import { NotFound } from '../NotFound'

type Mensagem = { tom: 'success' | 'danger'; texto: string } | null

const rotuloStatusPartida = { AGENDADA: 'Agendada', EM_ANDAMENTO: 'Em andamento', HOMOLOGADA: 'Homologada' } as const
const tomStatusPartida = { AGENDADA: 'gray', EM_ANDAMENTO: 'lime', HOMOLOGADA: 'green' } as const

/**
 * Gestão do torneio no modo integrado (RF-04.3 a RF-04.6, RN-03). Quem não
 * organiza o torneio vê tudo em modo leitura e só pode inscrever a própria
 * equipe; a API confere as permissões de qualquer forma.
 */
export function GestaoTorneioIntegrada({ slug }: { slug: string }) {
  const { dados, carregando, aplicar, recarregar } = useTorneioDetalhe(slug)
  const [aba, setAba] = useState('chaves')
  const [mensagem, setMensagem] = useState<Mensagem>(null)
  const [ocupado, setOcupado] = useState(false)
  const base = useLocation().pathname.startsWith('/admin') ? '/admin/torneios' : '/gestao/torneios'

  if (carregando) return <Card className="p-8 text-center text-[13px] text-ink-400">Carregando torneio…</Card>
  if (!dados?.detalhe) return <NotFound />
  const { torneio, detalhe, rodadas } = dados
  const individual = detalhe.formato === 'INDIVIDUAL'

  async function executar(acao: () => Promise<{ torneio: TorneioDetalheApi } | unknown>, sucesso: string) {
    setOcupado(true)
    setMensagem(null)
    try {
      const resposta = await acao()
      if (resposta && typeof resposta === 'object' && 'torneio' in resposta) aplicar((resposta as { torneio: TorneioDetalheApi }).torneio)
      else await recarregar()
      setMensagem({ tom: 'success', texto: sucesso })
      void recarregarTorneios()
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível concluir a ação.' })
    } finally {
      setOcupado(false)
    }
  }

  const pendentes = detalhe.inscricoesEquipes.filter((item) => item.status === 'PENDENTE').length
  const abas = [
    { value: 'chaves', label: individual ? 'Participantes' : 'Chave e resultados' },
    ...(individual ? [] : [{ value: 'inscricoes', label: 'Inscrições', count: pendentes || undefined }]),
    ...(detalhe.podeGerir ? [{ value: 'config', label: 'Configurações' }] : []),
  ]

  return (
    <div className="space-y-6">
      <Breadcrumb items={[{ label: 'Torneios', to: base }, { label: torneio.nome }]} />

      <PageHeader
        eyebrow={detalhe.podeGerir ? 'Gestão de torneios' : 'Torneio (somente leitura)'}
        title={torneio.nome}
        description={
          detalhe.podeGerir
            ? 'Gere a chave, lance e homologue resultados e controle as inscrições das equipes.'
            : `Organizado por ${torneio.organizador}. Você pode inscrever equipes da sua atlética enquanto as inscrições estiverem abertas.`
        }
        actions={
          detalhe.podeGerir && !individual ? (
            <Button
              size="md"
              icon={Shuffle}
              disabled={ocupado}
              onClick={() => {
                if (detalhe.partidas.length && !window.confirm('Refazer a chave? Os jogos atuais (sem resultado) serão substituídos.')) return
                void executar(() => torneiosApi.gerarChave(slug), 'Chave gerada. Publique-a em Configurações quando quiser.')
              }}
            >
              {detalhe.partidas.length ? 'Refazer chave' : 'Gerar chave'}
            </Button>
          ) : null
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-ink-200 bg-white px-4 py-3">
        <StatusBadge status={torneio.status} />
        <span className="text-[11px] text-ink-400">{torneio.periodo}</span>
        <span className="inline-flex items-center gap-1 text-[11px] text-ink-500">
          <MapPin className="h-3 w-3" aria-hidden /> {torneio.local}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] text-ink-500">
          <Users className="h-3 w-3" aria-hidden /> {torneio.equipes} equipes
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] text-ink-500">
          <Trophy className="h-3 w-3" aria-hidden /> {torneio.jogos} jogos
        </span>
        <Badge tone={detalhe.chavePublicada ? 'green' : 'amber'}>{detalhe.chavePublicada ? 'Chave publicada' : 'Chave não publicada'}</Badge>
        <span className="ml-auto text-[11px] text-ink-400">Organização: {torneio.organizador}</span>
      </div>

      {mensagem ? (
        <Alert tone={mensagem.tom} icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle} title={mensagem.texto} />
      ) : null}

      <Tabs items={abas} value={aba} onChange={setAba} />

      {aba === 'chaves' && individual ? (
        <Participantes detalhe={detalhe} ocupado={ocupado} executar={executar} />
      ) : null}

      {aba === 'chaves' && !individual ? (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <Card className="p-5">
              <p className="eyebrow">{torneio.modalidade} · {torneio.formato}</p>
              <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Chave do torneio</h2>
              {rodadas.length ? (
                <Bracket rounds={rodadas} className="mt-5" />
              ) : (
                <p className="mt-4 rounded-xl border border-dashed border-ink-200 p-6 text-center text-[13px] text-ink-400">
                  {detalhe.podeGerir ? 'Aprove as equipes e clique em “Gerar chave”.' : 'A chave ainda não foi publicada.'}
                </p>
              )}
            </Card>
            {detalhe.podeGerir && detalhe.partidas.length ? (
              <LancarResultado partidas={detalhe.partidas} ocupado={ocupado} executar={executar} eliminatoria={detalhe.formato === 'ELIMINATORIA'} />
            ) : null}
          </div>
          <aside className="space-y-4">
            <Alert tone="warning" icon={AlertTriangle} title="Resultados homologados (RN-03)">
              Depois de homologado, o placar só muda com justificativa, e a alteração fica registrada na auditoria com antes e
              depois. Na eliminatória, o vencedor avança automaticamente.
            </Alert>
            <Card className="p-5">
              <h2 className="font-display text-[15px] font-bold text-ink-950">Partidas</h2>
              <ul className="mt-3 space-y-2">
                {detalhe.partidas.map((partida) => (
                  <li key={partida.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="truncate text-ink-700">
                      {partida.equipeA?.nome ?? 'A definir'} {partida.placarA ?? '–'} x {partida.placarB ?? '–'} {partida.equipeB?.nome ?? 'A definir'}
                    </span>
                    <Badge tone={tomStatusPartida[partida.status]}>{rotuloStatusPartida[partida.status]}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          </aside>
        </div>
      ) : null}

      {aba === 'inscricoes' ? <Inscricoes detalhe={detalhe} ocupado={ocupado} executar={executar} /> : null}
      {aba === 'config' ? <Configuracoes detalhe={detalhe} ocupado={ocupado} executar={executar} /> : null}
    </div>
  )
}

type Executar = (acao: () => Promise<unknown>, sucesso: string) => Promise<void>

function LancarResultado({ partidas, ocupado, executar, eliminatoria }: { partidas: PartidaApi[]; ocupado: boolean; executar: Executar; eliminatoria: boolean }) {
  const jogaveis = partidas.filter((partida) => partida.equipeA && partida.equipeB)
  const [partidaId, setPartidaId] = useState(jogaveis.find((partida) => partida.status !== 'HOMOLOGADA')?.id ?? jogaveis[0]?.id ?? '')
  const partida = jogaveis.find((item) => item.id === partidaId)
  const [placarA, setPlacarA] = useState('')
  const [placarB, setPlacarB] = useState('')
  const [homologar, setHomologar] = useState(true)
  const [justificativa, setJustificativa] = useState('')

  useEffect(() => {
    setPlacarA(partida?.placarA?.toString() ?? '')
    setPlacarB(partida?.placarB?.toString() ?? '')
    setJustificativa('')
  }, [partida?.id, partida?.placarA, partida?.placarB])

  if (!jogaveis.length || !partida) return null
  const jaHomologada = partida.status === 'HOMOLOGADA'

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="eyebrow">Mesa</p>
          <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">{jaHomologada ? 'Corrigir resultado' : 'Lançar resultado'}</h2>
        </div>
        <Badge tone={tomStatusPartida[partida.status]}>{rotuloStatusPartida[partida.status]}</Badge>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Select label="Partida" value={partidaId} onChange={(event) => setPartidaId(event.target.value)} wrapperClassName="sm:col-span-2">
          {jogaveis.map((item) => (
            <option key={item.id} value={item.id}>
              {item.fase} · {item.equipeA!.nome} x {item.equipeB!.nome}
            </option>
          ))}
        </Select>
        <Input label={`Placar · ${partida.equipeA!.nome}`} inputMode="numeric" value={placarA} onChange={(event) => setPlacarA(event.target.value)} />
        <Input label={`Placar · ${partida.equipeB!.nome}`} inputMode="numeric" value={placarB} onChange={(event) => setPlacarB(event.target.value)} />
        {jaHomologada ? (
          <Input
            label="Justificativa da alteração (obrigatória)"
            value={justificativa}
            onChange={(event) => setJustificativa(event.target.value)}
            placeholder="Ex.: gol não computado na súmula"
            wrapperClassName="sm:col-span-2"
          />
        ) : null}
      </div>
      {!jaHomologada ? (
        <label className="mt-4 flex items-start gap-2.5 text-[11px] leading-relaxed text-ink-500">
          <input
            type="checkbox"
            checked={homologar}
            onChange={(event) => setHomologar(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-700 focus:ring-brand-500"
          />
          Homologar agora. Depois disso, alterações exigem justificativa (RN-03).
          {eliminatoria ? ' Na eliminatória não há empate: informe o placar com o desempate.' : ''}
        </label>
      ) : null}
      <Button
        size="md"
        icon={Check}
        className="mt-4"
        disabled={ocupado || placarA === '' || placarB === ''}
        onClick={() =>
          executar(
            () =>
              torneiosApi.resultado(partida.id, {
                placarA: Number(placarA),
                placarB: Number(placarB),
                status: jaHomologada || homologar ? 'HOMOLOGADA' : 'EM_ANDAMENTO',
                justificativa: jaHomologada ? justificativa : undefined,
              }),
            jaHomologada ? 'Resultado corrigido e registrado na auditoria.' : homologar ? 'Resultado homologado.' : 'Placar parcial salvo.',
          )
        }
      >
        {jaHomologada ? 'Salvar correção' : homologar ? 'Salvar e homologar' : 'Salvar placar parcial'}
      </Button>
    </Card>
  )
}

function Inscricoes({ detalhe, ocupado, executar }: { detalhe: TorneioDetalheApi; ocupado: boolean; executar: Executar }) {
  const [equipes, setEquipes] = useState<EquipeApi[]>([])
  const [equipeId, setEquipeId] = useState('')

  useEffect(() => {
    equipesApi
      .listar()
      .then(({ equipes: lista }) => {
        const compativeis = lista.filter((equipe) => !detalhe.modalidade || equipe.modalidade.slug === detalhe.modalidade.slug)
        setEquipes(compativeis)
        setEquipeId(compativeis[0]?.id ?? '')
      })
      .catch(() => setEquipes([]))
  }, [detalhe.modalidade])

  const tons = { PENDENTE: 'amber', APROVADA: 'green', RECUSADA: 'red' } as const
  const rotulos = { PENDENTE: 'Pendente', APROVADA: 'Aprovada', RECUSADA: 'Recusada' } as const

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <Card className="overflow-hidden">
        <div className="border-b border-ink-100 p-5">
          <p className="eyebrow">Equipes</p>
          <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Inscrições recebidas</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-ink-200 bg-ink-50/60 text-[10px] uppercase tracking-wider text-ink-400">
                <th className="px-5 py-2.5 font-semibold">Equipe</th>
                <th className="px-3 py-2.5 font-semibold">Atlética</th>
                <th className="px-3 py-2.5 font-semibold">Atletas</th>
                <th className="px-3 py-2.5 font-semibold">Status</th>
                <th className="px-5 py-2.5 text-right font-semibold">Ações</th>
              </tr>
            </thead>
            <tbody>
              {detalhe.inscricoesEquipes.map((inscricao) => (
                <tr key={inscricao.id} className="border-b border-ink-100 last:border-0">
                  <td className="px-5 py-3 text-[12px] font-medium text-ink-900">{inscricao.equipe.nome}</td>
                  <td className="px-3 py-3 text-[12px] text-ink-500">{inscricao.equipe.atletica}</td>
                  <td className="px-3 py-3 text-[12px] text-ink-500 tabular">{inscricao.equipe.atletas}</td>
                  <td className="px-3 py-3">
                    <Badge tone={tons[inscricao.status]}>{rotulos[inscricao.status]}</Badge>
                  </td>
                  <td className="px-5 py-3">
                    {detalhe.podeGerir && inscricao.status === 'PENDENTE' ? (
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          disabled={ocupado}
                          aria-label={`Aprovar ${inscricao.equipe.nome}`}
                          onClick={() => executar(() => torneiosApi.decidir(detalhe.slug, inscricao.id, true), `${inscricao.equipe.nome} aprovada.`)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-700 hover:bg-brand-100"
                        >
                          <Check className="h-4 w-4" aria-hidden />
                        </button>
                        <button
                          type="button"
                          disabled={ocupado}
                          aria-label={`Recusar ${inscricao.equipe.nome}`}
                          onClick={() => executar(() => torneiosApi.decidir(detalhe.slug, inscricao.id, false), `${inscricao.equipe.nome} recusada.`)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 hover:bg-red-50 hover:text-danger"
                        >
                          <X className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    ) : null}
                  </td>
                </tr>
              ))}
              {!detalhe.inscricoesEquipes.length ? (
                <tr>
                  <td colSpan={5} className="px-5 py-6 text-center text-[12px] text-ink-400">
                    Nenhuma equipe inscrita ainda.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="font-display text-[15px] font-bold text-ink-950">Inscrever equipe</h2>
        {detalhe.inscricoesAbertas ? (
          equipes.length ? (
            <div className="mt-3 space-y-3">
              <Select label="Equipe da sua atlética" value={equipeId} onChange={(event) => setEquipeId(event.target.value)}>
                {equipes.map((equipe) => (
                  <option key={equipe.id} value={equipe.id}>
                    {equipe.nome} · {equipe.elenco.atual} atletas
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                icon={ClipboardCheck}
                className="w-full justify-center"
                disabled={ocupado || !equipeId}
                onClick={() => executar(() => torneiosApi.inscreverEquipe(detalhe.slug, equipeId), 'Inscrição enviada. Aguarde a aprovação da organização.')}
              >
                Enviar inscrição
              </Button>
            </div>
          ) : (
            <p className="mt-2 text-[11px] text-ink-400">Sua atlética não tem equipe nesta modalidade. Crie uma em Equipes e atletas.</p>
          )
        ) : (
          <p className="mt-2 text-[11px] text-ink-400">As inscrições deste torneio estão encerradas.</p>
        )}
        <ul className="mt-4 space-y-1.5 border-t border-ink-100 pt-3 text-[11px] text-ink-500">
          <li>• Elenco de 8 a 14 atletas (RN-08).</li>
          <li>• Cada atleta joga em uma única equipe por modalidade.</li>
          <li>• A organização aprova antes de gerar a chave.</li>
        </ul>
      </Card>
    </div>
  )
}

function Participantes({ detalhe, ocupado, executar }: { detalhe: TorneioDetalheApi; ocupado: boolean; executar: Executar }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-ink-100 p-5">
        <p className="eyebrow">Torneio individual</p>
        <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Participantes ({detalhe.participantes.length})</h2>
        <p className="mt-1 text-[11px] text-ink-400">Os atletas se inscrevem pela página do torneio. A organização registra a colocação e o resultado.</p>
      </div>
      <div className="divide-y divide-ink-100">
        {detalhe.participantes.map((item) => (
          <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
            <div>
              <p className="text-[13px] font-medium text-ink-900">{item.nome}</p>
              <p className="text-[11px] text-ink-400">{item.prova ?? 'Prova a definir'}</p>
            </div>
            {detalhe.podeGerir ? (
              <form
                className="flex items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault()
                  const form = new FormData(event.currentTarget)
                  const colocacao = String(form.get('colocacao') ?? '')
                  void executar(
                    () => torneiosApi.colocacao(detalhe.slug, item.id, colocacao ? Number(colocacao) : null, String(form.get('resultado') ?? '') || undefined),
                    `Colocação de ${item.nome} salva.`,
                  )
                }}
              >
                <Input name="colocacao" label="Colocação" type="number" min={1} defaultValue={item.colocacao ?? ''} className="h-9 w-24" />
                <Input name="resultado" label="Resultado" defaultValue={item.resultado ?? ''} placeholder="31s20" className="h-9 w-28" />
                <Button type="submit" size="sm" variant="secondary" disabled={ocupado}>
                  Salvar
                </Button>
              </form>
            ) : (
              <span className="text-[12px] text-ink-600">{item.colocacao ? `${item.colocacao}º · ${item.resultado ?? ''}` : '—'}</span>
            )}
          </div>
        ))}
        {!detalhe.participantes.length ? <p className="px-5 py-6 text-center text-[12px] text-ink-400">Nenhum atleta inscrito ainda.</p> : null}
      </div>
    </Card>
  )
}

function Configuracoes({ detalhe, ocupado, executar }: { detalhe: TorneioDetalheApi; ocupado: boolean; executar: Executar }) {
  const [inscricoes, setInscricoes] = useState(detalhe.inscricoesAbertas)
  const [publicada, setPublicada] = useState(detalhe.chavePublicada)

  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">Configurações do torneio</h2>
      <p className="mt-1 text-[12px] text-ink-500">Alterações ficam registradas na auditoria (usuário, data, antes e depois).</p>
      <form
        className="mt-5 grid gap-3 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const campo = (nome: string) => String(form.get(nome) ?? '')
          void executar(
            () =>
              torneiosApi.atualizar(detalhe.slug, {
                nome: campo('nome'),
                local: campo('local'),
                inicio: campo('inicio'),
                fim: campo('fim'),
                inscricoesAte: campo('inscricoesAte'),
                regulamentoUrl: campo('regulamentoUrl') || undefined,
                inscricoesAbertas: inscricoes,
                chavePublicada: publicada,
              }),
            'Configurações salvas.',
          )
        }}
      >
        <Input label="Nome do torneio" name="nome" defaultValue={detalhe.nome} wrapperClassName="sm:col-span-2" />
        <Input label="Início" name="inicio" type="date" defaultValue={detalhe.inicio} />
        <Input label="Término" name="fim" type="date" defaultValue={detalhe.fim} />
        <Input label="Inscrições até" name="inscricoesAte" type="date" defaultValue={detalhe.inscricoesAte} />
        <Input label="Local" name="local" defaultValue={detalhe.local} />
        <Input label="Link do regulamento (PDF)" name="regulamentoUrl" type="url" defaultValue={detalhe.regulamentoUrl ?? ''} wrapperClassName="sm:col-span-2" />
        <div className="space-y-3 border-t border-ink-100 pt-4 sm:col-span-2">
          <Switch checked={publicada} onChange={setPublicada} label="Publicar a chave para o público" />
          <Switch checked={inscricoes} onChange={setInscricoes} label="Permitir novas inscrições" />
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" size="md" disabled={ocupado}>
            Salvar alterações
          </Button>
        </div>
      </form>
    </Card>
  )
}
