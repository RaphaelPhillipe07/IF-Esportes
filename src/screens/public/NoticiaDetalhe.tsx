import { useParams } from 'react-router-dom'
import { CalendarDays, Clock, FileText, Paperclip, User } from 'lucide-react'
import { useNoticia } from '@/data/noticias'
import { asset } from '@/lib/assets'
import { formatDate } from '@/lib/format'
import { Badge, Breadcrumb, ButtonLink, Card } from '@/components/ui'
import { NotFound } from '../NotFound'

/** RF-06.2 — detalhe da publicação: título, data, autoria, conteúdo e anexos. */
export function NoticiaDetalhe() {
  const { slug } = useParams()
  const { noticia, carregando } = useNoticia(slug)

  if (carregando) return <div className="container-page py-16 text-center text-[13px] text-ink-400">Carregando…</div>
  if (!noticia) return <NotFound />

  return (
    <div className="container-page py-6 md:py-10">
      <Breadcrumb items={[{ label: 'Início', to: '/' }, { label: 'Notícias e editais', to: '/noticias' }, { label: noticia.titulo }]} />

      <article className="mx-auto mt-6 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={noticia.categoria === 'Edital' ? 'amber' : noticia.categoria === 'Comunicado' ? 'blue' : 'green'}>{noticia.categoria}</Badge>
          {noticia.destaque ? <Badge tone="lime">Destaque</Badge> : null}
        </div>
        <h1 className="mt-4 text-balance font-display text-3xl font-extrabold leading-tight tracking-tight text-ink-950 md:text-4xl">
          {noticia.titulo}
        </h1>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-[12px] text-ink-500">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden /> {formatDate(noticia.data)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <User className="h-3.5 w-3.5" aria-hidden /> {noticia.autor}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden /> {noticia.leitura}
          </span>
        </div>

        <img src={asset(noticia.imagem)} alt="" className="mt-6 aspect-[16/7] w-full rounded-2xl object-cover" />

        <p className="mt-6 text-[15px] font-medium leading-relaxed text-ink-700">{noticia.resumo}</p>
        <div className="mt-4 space-y-4 text-[14px] leading-relaxed text-ink-600">
          {noticia.conteudo
            .split(/\n{2,}/)
            .filter((paragrafo) => paragrafo.trim() && paragrafo.trim() !== noticia.resumo)
            .map((paragrafo, indice) => (
              <p key={indice}>{paragrafo}</p>
            ))}
        </div>

        {noticia.anexos.length ? (
          <Card className="mt-8 p-5">
            <h2 className="flex items-center gap-2 font-display text-[15px] font-bold text-ink-950">
              <Paperclip className="h-4 w-4 text-ink-400" aria-hidden /> Anexos
            </h2>
            <ul className="mt-3 space-y-2">
              {noticia.anexos.map((anexo) => (
                <li key={anexo.id}>
                  <a
                    href={anexo.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="flex items-center gap-2 rounded-xl border border-ink-200 px-3 py-2.5 text-[12px] font-medium text-ink-700 hover:border-brand-300 hover:bg-brand-50/50"
                  >
                    <FileText className="h-4 w-4 text-ink-400" aria-hidden /> {anexo.titulo}
                  </a>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <div className="mt-8">
          <ButtonLink to="/noticias" variant="secondary" size="md">
            Ver todas as publicações
          </ButtonLink>
        </div>
      </article>
    </div>
  )
}
