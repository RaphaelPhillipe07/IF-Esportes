import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Eye, EyeOff, Megaphone, Plus, Star } from 'lucide-react'
import { recarregarNoticias } from '@/data/noticias'
import { useAuth } from '@/auth/AuthContext'
import { ApiError, apiHabilitada, noticiasApi, type DadosNoticia, type NoticiaApi } from '@/lib/api'
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, Select } from '@/components/ui'

const CATEGORIAS = { NOTICIA: 'Notícia', EDITAL: 'Edital', COMUNICADO: 'Comunicado' } as const

/**
 * Publicações da coordenação e das atléticas (RF-06.3): rascunho, publicação,
 * destaque único na home (RF-06.4, só coordenação) e anexos (RF-06.5).
 */
export function Publicacoes() {
  const { usuario } = useAuth()
  const admin = usuario?.papel === 'ADMIN'
  const [lista, setLista] = useState<NoticiaApi[] | null>(null)
  const [editando, setEditando] = useState<NoticiaApi | 'nova' | null>(null)
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)
  const [erros, setErros] = useState<Record<string, string>>({})

  const carregar = useCallback(async () => {
    try {
      setLista((await noticiasApi.gestao()).noticias)
    } catch (falha) {
      setLista([])
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Erro ao carregar publicações.' })
    }
  }, [])

  useEffect(() => {
    if (apiHabilitada) void carregar()
  }, [carregar])

  if (!apiHabilitada) {
    return <EmptyState icon={Megaphone} title="Publicações no modo integrado" description="Rode o app com VITE_API_URL para publicar notícias e editais." />
  }

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setMensagem(null)
    setErros({})
    try {
      await acao()
      setMensagem({ tom: 'success', texto: sucesso })
      setEditando(null)
      await carregar()
      void recarregarNoticias()
    } catch (falha) {
      if (!(falha instanceof ApiError)) throw falha
      setErros(Object.fromEntries(Object.keys(falha.campos).map((nome) => [nome, falha.campo(nome) ?? ''])))
      setMensagem({ tom: 'danger', texto: falha.message })
    }
  }

  function salvar(formulario: HTMLFormElement, publicar: boolean) {
    const form = new FormData(formulario)
    const campo = (nome: string) => String(form.get(nome) ?? '').trim()
    const anexos = [1, 2]
      .map((n) => ({ titulo: campo(`anexoTitulo${n}`), url: campo(`anexoUrl${n}`) }))
      .filter((anexo) => anexo.titulo || anexo.url)
    const dados: DadosNoticia = {
      titulo: campo('titulo'),
      categoria: campo('categoria') as DadosNoticia['categoria'],
      resumo: campo('resumo'),
      conteudo: campo('conteudo'),
      imagemUrl: campo('imagemUrl') || null,
      anexos,
      publicar,
      destaque: admin && form.get('destaque') === 'on' && publicar,
    }
    void executar(
      () => (editando && editando !== 'nova' ? noticiasApi.atualizar(editando.slug, dados) : noticiasApi.criar(dados)),
      publicar ? 'Publicação no ar.' : 'Rascunho salvo.',
    )
  }

  const atual = editando && editando !== 'nova' ? editando : null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={admin ? 'Coordenação' : 'Atlética'}
        title="Notícias e editais"
        description={
          admin
            ? 'Publique notícias, comunicados e editais. Escolha a publicação em destaque na home (uma por vez).'
            : 'Publique notícias e comunicados da sua atlética. Editais e destaque da home são da coordenação.'
        }
        actions={
          <Button size="md" icon={Plus} onClick={() => setEditando(editando ? null : 'nova')}>
            {editando ? 'Fechar editor' : 'Nova publicação'}
          </Button>
        }
      />

      {mensagem ? <Alert tone={mensagem.tom} icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle} title={mensagem.texto} /> : null}

      {editando ? (
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">{atual ? 'Editar publicação' : 'Nova publicação'}</h2>
          <form
            key={atual?.id ?? 'nova'}
            className="mt-4 grid gap-3 md:grid-cols-[1fr_200px]"
            onSubmit={(event) => {
              event.preventDefault()
              salvar(event.currentTarget, true)
            }}
            noValidate
          >
            <Input label="Título" name="titulo" defaultValue={atual?.titulo} error={erros.titulo} />
            <Select label="Categoria" name="categoria" defaultValue={atual?.categoria ?? 'NOTICIA'}>
              {Object.entries(CATEGORIAS)
                .filter(([valor]) => admin || valor !== 'EDITAL')
                .map(([valor, rotulo]) => (
                  <option key={valor} value={valor}>
                    {rotulo}
                  </option>
                ))}
            </Select>
            <Input label="Resumo" name="resumo" defaultValue={atual?.resumo} error={erros.resumo} wrapperClassName="md:col-span-2" />
            <label className="md:col-span-2">
              <span className="text-[12px] font-semibold text-ink-700">Conteúdo</span>
              <textarea
                name="conteudo"
                rows={6}
                defaultValue={atual?.conteudo}
                className="mt-1.5 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-[13px] text-ink-900 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
                placeholder="Separe os parágrafos com uma linha em branco."
              />
              {erros.conteudo ? <span className="mt-1 block text-[11px] text-danger">{erros.conteudo}</span> : null}
            </label>
            <Input label="Imagem de capa (link, opcional)" name="imagemUrl" type="url" defaultValue={atual?.imagemUrl ?? ''} error={erros.imagemUrl} wrapperClassName="md:col-span-2" />
            {[1, 2].map((n) => (
              <div key={n} className="grid gap-2 sm:grid-cols-[1fr_1.4fr] md:col-span-2">
                <Input label={`Anexo ${n} · nome`} name={`anexoTitulo${n}`} defaultValue={atual?.anexos[n - 1]?.titulo} placeholder="Edital completo (PDF)" />
                <Input label={`Anexo ${n} · link`} name={`anexoUrl${n}`} type="url" defaultValue={atual?.anexos[n - 1]?.url} placeholder="https://…" error={erros.anexos} />
              </div>
            ))}
            {admin ? (
              <label className="flex items-center gap-2 text-[12px] text-ink-600 md:col-span-2">
                <input type="checkbox" name="destaque" defaultChecked={atual?.destaque} className="h-4 w-4 rounded border-ink-300 text-brand-700" />
                Destacar na home (substitui o destaque atual)
              </label>
            ) : null}
            <div className="flex flex-wrap gap-2 md:col-span-2">
              <Button type="submit" size="md" icon={Eye}>
                Publicar
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={(event) => event.currentTarget.form && salvar(event.currentTarget.form, false)}
              >
                Salvar como rascunho
              </Button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="divide-y divide-ink-100">
          {(lista ?? []).map((noticia) => (
            <div key={noticia.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={noticia.status === 'PUBLICADA' ? 'green' : 'gray'}>{noticia.status === 'PUBLICADA' ? 'Publicada' : 'Rascunho'}</Badge>
                  <Badge tone="outline">{CATEGORIAS[noticia.categoria]}</Badge>
                  {noticia.destaque ? (
                    <Badge tone="lime">
                      <Star className="mr-1 inline h-3 w-3" aria-hidden />
                      Destaque
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1.5 truncate text-[13px] font-semibold text-ink-900">{noticia.titulo}</p>
                <p className="text-[11px] text-ink-400">
                  {noticia.autor} · {new Date(noticia.publicadaEm ?? noticia.atualizadoEm).toLocaleDateString('pt-BR')} · {noticia.anexos.length} anexo(s)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {noticia.status === 'PUBLICADA' ? (
                  <Link to={`/noticias/${noticia.slug}`} className="text-[11px] font-semibold text-brand-700 hover:text-brand-900">
                    Ver
                  </Link>
                ) : null}
                {admin || noticia.autorId === usuario?.id ? (
                  <>
                    <Button size="sm" variant="secondary" onClick={() => setEditando(noticia)}>
                      Editar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      icon={noticia.status === 'PUBLICADA' ? EyeOff : Eye}
                      onClick={() =>
                        executar(
                          () => noticiasApi.atualizar(noticia.slug, { publicar: noticia.status !== 'PUBLICADA' }),
                          noticia.status === 'PUBLICADA' ? 'Publicação retirada do ar.' : 'Publicação no ar.',
                        )
                      }
                    >
                      {noticia.status === 'PUBLICADA' ? 'Despublicar' : 'Publicar'}
                    </Button>
                    {admin && noticia.status === 'PUBLICADA' && !noticia.destaque ? (
                      <Button size="sm" variant="ghost" icon={Star} onClick={() => executar(() => noticiasApi.atualizar(noticia.slug, { destaque: true }), 'Destaque da home atualizado.')}>
                        Destacar
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </div>
            </div>
          ))}
          {lista && !lista.length ? <p className="p-6 text-center text-[12px] text-ink-400">Nenhuma publicação ainda.</p> : null}
          {!lista ? <p className="p-6 text-center text-[12px] text-ink-400">Carregando…</p> : null}
        </div>
      </Card>
    </div>
  )
}
