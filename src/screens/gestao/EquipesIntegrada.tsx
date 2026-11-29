import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Plus, UserMinus, UserPlus, Users } from 'lucide-react'
import { useModalidades } from '@/data/catalogo'
import { modalidades as modalidadesMock } from '@/data/mock'
import { ApiError, equipesApi, type EquipeApi } from '@/lib/api'
import { cn } from '@/lib/cn'
import { Alert, Avatar, Badge, Button, Card, EmptyState, Input, PageHeader, Progress, Select } from '@/components/ui'
import { SportIcon } from '@/components/Brand'

const GENEROS = { MASCULINO: 'Masculino', FEMININO: 'Feminino', MISTO: 'Misto' } as const
const sportDe = (slug: string) => modalidadesMock.find((item) => item.slug === slug)?.sport ?? 'futsal'

/** Equipes e atletas no modo integrado (RF-04.4, RN-08): elenco real, frequência e vínculo por matrícula. */
export function EquipesIntegrada() {
  const [equipes, setEquipes] = useState<EquipeApi[] | null>(null)
  const [selecionada, setSelecionada] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  const carregar = useCallback(async () => {
    try {
      const { equipes: lista } = await equipesApi.listar()
      setEquipes(lista)
      setSelecionada((atual) => atual ?? lista[0]?.id ?? null)
    } catch (falha) {
      setEquipes([])
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível carregar as equipes.' })
    }
  }, [])

  useEffect(() => {
    void carregar()
  }, [carregar])

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setOcupado(true)
    setMensagem(null)
    try {
      await acao()
      setMensagem({ tom: 'success', texto: sucesso })
      await carregar()
      return true
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível concluir a ação.' })
      return false
    } finally {
      setOcupado(false)
    }
  }

  const equipe = equipes?.find((item) => item.id === selecionada) ?? null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Equipes"
        title="Equipes e atletas"
        description="Cadastre equipes, vincule atletas pela matrícula e acompanhe a frequência de cada integrante."
        actions={
          <Button size="md" icon={Plus} onClick={() => setCriando((valor) => !valor)}>
            {criando ? 'Fechar' : 'Nova equipe'}
          </Button>
        }
      />

      {mensagem ? (
        <Alert tone={mensagem.tom} icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle} title={mensagem.texto} />
      ) : null}

      {criando ? (
        <NovaEquipe
          ocupado={ocupado}
          aoCriar={async (dados) => {
            const ok = await executar(() => equipesApi.criar(dados), `Equipe ${dados.nome} criada.`)
            if (ok) setCriando(false)
          }}
        />
      ) : null}

      {!equipes ? (
        <Card className="p-8 text-center text-[13px] text-ink-400">Carregando equipes…</Card>
      ) : !equipes.length ? (
        <EmptyState icon={Users} title="Nenhuma equipe ainda" description="Crie a primeira equipe da sua atlética." />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {equipes.map((item) => {
              const ativa = item.id === selecionada
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelecionada(item.id)}
                  className={cn(
                    'rounded-2xl border bg-white p-4 text-left shadow-card transition-all',
                    ativa ? 'border-brand-600 ring-1 ring-brand-600' : 'border-ink-200/80 hover:border-brand-300',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                      <SportIcon sport={sportDe(item.modalidade.slug)} className="h-4 w-4" />
                    </span>
                    <Badge tone={item.elenco.aptaParaTorneio ? 'green' : 'amber'}>
                      {item.elenco.aptaParaTorneio ? 'Apta' : 'Em formação'}
                    </Badge>
                  </div>
                  <p className="mt-3 text-[13px] font-semibold text-ink-900">{item.nome}</p>
                  <p className="text-[10px] text-ink-400">
                    {item.modalidade.nome} · {GENEROS[item.genero]} · {item.atletica.nome}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <Progress
                      value={(item.elenco.atual / item.elenco.maximo) * 100}
                      tone={item.elenco.aptaParaTorneio ? 'brand' : 'amber'}
                      size="sm"
                      className="flex-1"
                    />
                    <span className="text-[9px] text-ink-400 tabular">
                      {item.elenco.atual}/{item.elenco.maximo}
                    </span>
                  </div>
                </button>
              )
            })}
          </div>

          {equipe ? (
            <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
              <Card className="overflow-hidden">
                <div className="flex flex-col gap-3 border-b border-ink-100 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="eyebrow">Elenco · técnico {equipe.tecnico}</p>
                    <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">
                      {equipe.nome} <span className="text-ink-400">({equipe.atletas.length})</span>
                    </h2>
                  </div>
                  <VincularAtleta
                    ocupado={ocupado}
                    aoVincular={(matricula, posicao) =>
                      executar(() => equipesApi.adicionarAtleta(equipe.id, matricula, posicao), 'Atleta vinculado.')
                    }
                  />
                </div>
                <div className="divide-y divide-ink-100">
                  {equipe.atletas.map((atleta) => (
                    <div key={atleta.usuarioId} className="flex items-center justify-between gap-3 px-5 py-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar name={atleta.nome} size="xs" />
                        <div className="min-w-0">
                          <p className="truncate text-[12px] font-medium text-ink-900">{atleta.nome}</p>
                          <p className="text-[10px] text-ink-400">
                            {atleta.matricula} · {atleta.posicao ?? 'Sem posição'}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="w-12 text-right text-[11px] text-ink-500 tabular">
                          {atleta.frequencia === null ? '—' : `${atleta.frequencia}%`}
                        </span>
                        <Badge tone={atleta.situacao === 'Ativo' ? 'green' : 'amber'}>{atleta.situacao}</Badge>
                        <button
                          type="button"
                          disabled={ocupado}
                          aria-label={`Remover ${atleta.nome}`}
                          onClick={() => {
                            if (!window.confirm(`Remover ${atleta.nome} da equipe?`)) return
                            void executar(() => equipesApi.removerAtleta(equipe.id, atleta.usuarioId), 'Atleta removido.')
                          }}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-400 hover:bg-red-50 hover:text-danger"
                        >
                          <UserMinus className="h-4 w-4" aria-hidden />
                        </button>
                      </div>
                    </div>
                  ))}
                  {!equipe.atletas.length ? <p className="px-5 py-6 text-center text-[12px] text-ink-400">Nenhum atleta vinculado.</p> : null}
                </div>
              </Card>

              <aside className="space-y-4">
                <Card className="p-5">
                  <h2 className="font-display text-[15px] font-bold text-ink-950">Torneios da equipe</h2>
                  <ul className="mt-3 space-y-2">
                    {equipe.torneios.map((torneio) => (
                      <li key={torneio.slug} className="flex items-center justify-between gap-2 text-[12px]">
                        <Link to={`/torneios/${torneio.slug}`} className="truncate font-medium text-brand-700 hover:text-brand-900">
                          {torneio.nome}
                        </Link>
                        <Badge tone={torneio.status === 'APROVADA' ? 'green' : torneio.status === 'PENDENTE' ? 'amber' : 'red'}>
                          {torneio.status === 'APROVADA' ? 'Aprovada' : torneio.status === 'PENDENTE' ? 'Pendente' : 'Recusada'}
                        </Badge>
                      </li>
                    ))}
                    {!equipe.torneios.length ? <li className="text-[11px] text-ink-400">Ainda não inscrita em torneios.</li> : null}
                  </ul>
                  <Link to="/gestao/torneios" className="mt-3 inline-block text-[11px] font-semibold text-brand-700 hover:text-brand-900">
                    Inscrever em torneio →
                  </Link>
                </Card>
                <Alert tone="info" title="Regras do elenco (RN-08)">
                  De {equipe.elenco.minimo} a {equipe.elenco.maximo} atletas para disputar torneios. Cada atleta joga em uma única
                  equipe por modalidade; a frequência vem das turmas da mesma modalidade.
                </Alert>
              </aside>
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}

function VincularAtleta({ ocupado, aoVincular }: { ocupado: boolean; aoVincular: (matricula: string, posicao?: string) => Promise<unknown> }) {
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (event) => {
        event.preventDefault()
        const formulario = event.currentTarget
        const form = new FormData(formulario)
        const ok = await aoVincular(String(form.get('matricula') ?? '').trim(), String(form.get('posicao') ?? '').trim() || undefined)
        if (ok) formulario.reset()
      }}
    >
      <Input name="matricula" label="Matrícula do atleta" inputMode="numeric" placeholder="2023110405" className="h-9 w-40" required />
      <Input name="posicao" label="Posição" placeholder="Ala" className="h-9 w-28" />
      <Button type="submit" size="sm" variant="secondary" icon={UserPlus} disabled={ocupado}>
        Vincular
      </Button>
    </form>
  )
}

function NovaEquipe({
  ocupado,
  aoCriar,
}: {
  ocupado: boolean
  aoCriar: (dados: { nome: string; modalidadeSlug: string; genero: EquipeApi['genero']; tecnico: string }) => Promise<void>
}) {
  const { modalidades } = useModalidades()
  return (
    <Card className="p-5">
      <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">Nova equipe</h2>
      <form
        className="mt-4 grid gap-3 md:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          const campo = (nome: string) => String(form.get(nome) ?? '').trim()
          void aoCriar({ nome: campo('nome'), modalidadeSlug: campo('modalidadeSlug'), genero: campo('genero') as EquipeApi['genero'], tecnico: campo('tecnico') })
        }}
      >
        <Input label="Nome" name="nome" placeholder="Águia Handebol" required />
        <Select label="Modalidade" name="modalidadeSlug" defaultValue="handebol">
          {modalidades.map((modalidade) => (
            <option key={modalidade.slug} value={modalidade.slug}>
              {modalidade.nome}
            </option>
          ))}
        </Select>
        <Select label="Categoria" name="genero" defaultValue="MISTO">
          {Object.entries(GENEROS).map(([valor, rotulo]) => (
            <option key={valor} value={valor}>
              {rotulo}
            </option>
          ))}
        </Select>
        <Input label="Técnico" name="tecnico" placeholder="Nome do técnico" required />
        <div className="md:col-span-4">
          <Button type="submit" size="md" disabled={ocupado}>
            Criar equipe
          </Button>
        </div>
      </form>
    </Card>
  )
}
