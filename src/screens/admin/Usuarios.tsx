import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, Plus, ShieldCheck, UserCog } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext'
import { ApiError, adminApi, apiHabilitada, type AtleticaApi, type Papel, type UsuarioAdminApi } from '@/lib/api'
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, SearchInput, Select } from '@/components/ui'
import { ROTULO_PAPEL } from './auditoriaRotulos'

/**
 * Usuários, papéis e atléticas (RF-01.4, RN-05): só a coordenação eleva
 * permissões, representante precisa de atlética e a troca derruba as
 * sessões do usuário.
 */
export function Usuarios() {
  const { usuario: eu } = useAuth()
  const [busca, setBusca] = useState('')
  const [usuarios, setUsuarios] = useState<UsuarioAdminApi[]>([])
  const [atleticas, setAtleticas] = useState<AtleticaApi[]>([])
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)

  const carregar = useCallback(async (termo: string) => {
    const [{ usuarios: lista }, { atleticas: grupos }] = await Promise.all([adminApi.usuarios(termo || undefined), adminApi.atleticas()])
    setUsuarios(lista)
    setAtleticas(grupos)
  }, [])

  useEffect(() => {
    if (!apiHabilitada) return
    const timer = setTimeout(() => void carregar(busca).catch(() => undefined), 250)
    return () => clearTimeout(timer)
  }, [busca, carregar])

  if (!apiHabilitada) {
    return <EmptyState icon={UserCog} title="Gestão de usuários no modo integrado" description="Rode o app com VITE_API_URL para gerenciar papéis e atléticas." />
  }

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setMensagem(null)
    try {
      await acao()
      setMensagem({ tom: 'success', texto: sucesso })
      await carregar(busca)
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível concluir.' })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administração"
        title="Usuários e atléticas"
        description="Atribua papéis (aluno, atlética, coordenação) e vincule representantes às atléticas. Toda mudança fica na auditoria."
      />

      {mensagem ? <Alert tone={mensagem.tom} icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle} title={mensagem.texto} /> : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-ink-100 p-5 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">Usuários</h2>
            <SearchInput placeholder="Buscar por nome ou e-mail" value={busca} onChange={(event) => setBusca(event.target.value)} className="w-full sm:w-72" />
          </div>
          <div className="divide-y divide-ink-100">
            {usuarios.map((usuario) => (
              <LinhaUsuario
                key={usuario.id}
                usuario={usuario}
                atleticas={atleticas}
                ehVoce={usuario.id === eu?.id}
                aoSalvar={(papel, atleticaId) =>
                  executar(() => adminApi.alterarPapel(usuario.id, papel, atleticaId), `${usuario.nome} agora é ${ROTULO_PAPEL[papel]}. As sessões dele(a) foram encerradas.`)
                }
              />
            ))}
            {!usuarios.length ? <p className="p-6 text-center text-[12px] text-ink-400">Nenhum usuário encontrado.</p> : null}
          </div>
        </Card>

        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="font-display text-[15px] font-bold text-ink-950">Atléticas</h2>
            <ul className="mt-3 space-y-2.5">
              {atleticas.map((atletica) => (
                <li key={atletica.id} className="text-[12px]">
                  <p className="font-semibold text-ink-800">{atletica.nome}</p>
                  <p className="text-[10px] text-ink-400">
                    {atletica.curso ?? 'Sem curso'} · {atletica.equipes} equipes · {atletica.atletas} atletas ·{' '}
                    {atletica.representantes.map((r) => r.nome).join(', ') || 'sem representante'}
                  </p>
                </li>
              ))}
            </ul>
            <form
              className="mt-4 space-y-2 border-t border-ink-100 pt-4"
              onSubmit={(event) => {
                event.preventDefault()
                const formulario = event.currentTarget
                const form = new FormData(formulario)
                void executar(
                  () => adminApi.criarAtletica(String(form.get('nome') ?? '').trim(), String(form.get('curso') ?? '').trim() || undefined),
                  'Atlética criada.',
                ).then(() => formulario.reset())
              }}
            >
              <Input name="nome" label="Nova atlética" placeholder="Atlética Fênix" required />
              <Input name="curso" label="Curso (opcional)" placeholder="Engenharia Mecânica" />
              <Button type="submit" size="sm" icon={Plus} className="w-full justify-center">
                Criar atlética
              </Button>
            </form>
          </Card>
          <Alert tone="info" icon={ShieldCheck} title="Regras de permissão">
            Só a coordenação atribui papéis (RF-01.4). Representante de atlética precisa estar vinculado a uma atlética
            (RN-05). Você não pode alterar o próprio papel.
          </Alert>
        </aside>
      </div>
    </div>
  )
}

function LinhaUsuario({
  usuario,
  atleticas,
  ehVoce,
  aoSalvar,
}: {
  usuario: UsuarioAdminApi
  atleticas: AtleticaApi[]
  ehVoce: boolean
  aoSalvar: (papel: Papel, atleticaId?: string) => void
}) {
  const [papel, setPapel] = useState<Papel>(usuario.papel)
  const [atleticaId, setAtleticaId] = useState(usuario.atleticaId ?? atleticas[0]?.id ?? '')
  const alterado = papel !== usuario.papel || (papel === 'ATLETICA' && atleticaId !== usuario.atleticaId)

  return (
    <div className="flex flex-col gap-3 px-5 py-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium text-ink-900">
          {usuario.nome} {ehVoce ? <Badge tone="outline">você</Badge> : null}
        </p>
        <p className="truncate text-[11px] text-ink-400">
          {usuario.email} · {usuario.matricula} {usuario.emailVerificado ? '' : '· e-mail não verificado'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label={`Papel de ${usuario.nome}`} value={papel} disabled={ehVoce} onChange={(event) => setPapel(event.target.value as Papel)} className="h-9 w-36 text-[12px]">
          {(Object.keys(ROTULO_PAPEL) as Papel[]).map((valor) => (
            <option key={valor} value={valor}>
              {ROTULO_PAPEL[valor]}
            </option>
          ))}
        </Select>
        {papel === 'ATLETICA' ? (
          <Select aria-label="Atlética" value={atleticaId} onChange={(event) => setAtleticaId(event.target.value)} className="h-9 w-44 text-[12px]">
            {atleticas.map((atletica) => (
              <option key={atletica.id} value={atletica.id}>
                {atletica.nome}
              </option>
            ))}
          </Select>
        ) : null}
        <Button size="sm" variant="secondary" disabled={!alterado || ehVoce} onClick={() => aoSalvar(papel, papel === 'ATLETICA' ? atleticaId : undefined)}>
          Salvar
        </Button>
      </div>
    </div>
  )
}
