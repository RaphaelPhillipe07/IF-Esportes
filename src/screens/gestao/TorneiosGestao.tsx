import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Plus, Trophy } from 'lucide-react'
import { useModalidades } from '@/data/catalogo'
import { recarregarTorneios, useTorneios } from '@/data/torneios'
import { useAuth } from '@/auth/AuthContext'
import { ApiError, apiHabilitada, torneiosApi, type FormatoTorneioApi } from '@/lib/api'
import { Alert, Badge, Button, Card, Input, PageHeader, Select } from '@/components/ui'
import { SportIcon } from '@/components/Brand'
import { StatusBadge } from '@/components/cards'

/** Torneios para a gestão (atlética/coordenação) e criação de novo torneio (RF-04.3). */
export function TorneiosGestao() {
  const { torneios } = useTorneios()
  const { usuario } = useAuth()
  const base = useLocation().pathname.startsWith('/admin') ? '/admin/torneios' : '/gestao/torneios'
  const [criando, setCriando] = useState(false)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Gestão de torneios"
        title="Torneios"
        description="Crie torneios, inscreva as equipes da sua atlética e gerencie chaves e resultados dos torneios que você organiza."
        actions={
          apiHabilitada ? (
            <Button size="md" icon={Plus} onClick={() => setCriando((valor) => !valor)}>
              {criando ? 'Fechar formulário' : 'Novo torneio'}
            </Button>
          ) : null
        }
      />

      {criando ? <NovoTorneio base={base} /> : null}

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {torneios.map((torneio) => (
          <Link
            key={torneio.slug}
            to={`${base}/${torneio.slug}`}
            className="group rounded-2xl border border-ink-200/80 bg-white p-4 shadow-card transition-colors hover:border-brand-300"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                <SportIcon sport={torneio.sport} className="h-4 w-4" />
              </span>
              <StatusBadge status={torneio.status} />
            </div>
            <p className="mt-3 text-[14px] font-semibold text-ink-900">{torneio.nome}</p>
            <p className="text-[11px] text-ink-400">
              {torneio.modalidade} · {torneio.periodo}
            </p>
            <div className="mt-3 flex items-center justify-between text-[11px]">
              <Badge tone="outline">{torneio.organizador}</Badge>
              <span className="inline-flex items-center gap-1 font-semibold text-brand-700">
                {usuario?.papel === 'ADMIN' || (apiHabilitada && torneio.organizador !== 'Coordenação de Esportes') ? 'Gerenciar' : 'Abrir'}
                <ArrowRight className="h-3 w-3" aria-hidden />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

const FORMATOS: { valor: FormatoTorneioApi; rotulo: string }[] = [
  { valor: 'ELIMINATORIA', rotulo: 'Eliminatória simples' },
  { valor: 'PONTOS_CORRIDOS', rotulo: 'Pontos corridos' },
  { valor: 'INDIVIDUAL', rotulo: 'Individual (provas)' },
]

function NovoTorneio({ base }: { base: string }) {
  const navigate = useNavigate()
  const { modalidades } = useModalidades()
  const [erros, setErros] = useState<Record<string, string>>({})
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)

  async function criar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const campo = (nome: string) => String(form.get(nome) ?? '')
    setEnviando(true)
    setErros({})
    setErro(null)
    try {
      const { torneio } = await torneiosApi.criar({
        nome: campo('nome'),
        modalidadeSlug: campo('modalidadeSlug') || null,
        descricao: campo('descricao'),
        local: campo('local'),
        inicio: campo('inicio'),
        fim: campo('fim'),
        inscricoesAte: campo('inscricoesAte'),
        formato: campo('formato') as FormatoTorneioApi,
        regulamentoUrl: campo('regulamentoUrl') || undefined,
      })
      void recarregarTorneios()
      navigate(`${base}/${torneio.slug}`)
    } catch (falha) {
      if (!(falha instanceof ApiError)) throw falha
      setErros(Object.fromEntries(Object.keys(falha.campos).map((nome) => [nome, falha.campo(nome) ?? ''])))
      setErro(falha.message)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2">
        <Trophy className="h-4 w-4 text-brand-700" aria-hidden />
        <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">Novo torneio</h2>
      </div>
      {erro ? <Alert tone="danger" icon={AlertTriangle} className="mt-4" title={erro} /> : null}
      <form className="mt-4 grid gap-3 md:grid-cols-2" onSubmit={criar} noValidate>
        <Input label="Nome" name="nome" placeholder="Ex.: Copa de Basquete 2026" error={erros.nome} wrapperClassName="md:col-span-2" />
        <Select label="Formato" name="formato" defaultValue="ELIMINATORIA">
          {FORMATOS.map((formato) => (
            <option key={formato.valor} value={formato.valor}>
              {formato.rotulo}
            </option>
          ))}
        </Select>
        <Select label="Modalidade" name="modalidadeSlug" defaultValue="futsal">
          <option value="">Multiesportivo / sem modalidade</option>
          {modalidades.map((modalidade) => (
            <option key={modalidade.slug} value={modalidade.slug}>
              {modalidade.nome}
            </option>
          ))}
        </Select>
        <Input label="Início" name="inicio" type="date" error={erros.inicio} />
        <Input label="Término" name="fim" type="date" error={erros.fim} />
        <Input label="Inscrições até" name="inscricoesAte" type="date" error={erros.inscricoesAte} />
        <Input label="Local" name="local" placeholder="Ginásio Poliesportivo" error={erros.local} />
        <Input label="Link do regulamento (PDF, opcional)" name="regulamentoUrl" type="url" error={erros.regulamentoUrl} wrapperClassName="md:col-span-2" />
        <label className="md:col-span-2">
          <span className="text-[12px] font-semibold text-ink-700">Descrição</span>
          <textarea
            name="descricao"
            rows={3}
            className="mt-1.5 w-full rounded-xl border border-ink-200 bg-white px-3.5 py-2.5 text-[13px] text-ink-900 focus:border-brand-600 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            placeholder="Público, regras principais, premiação…"
          />
          {erros.descricao ? <span className="mt-1 block text-[11px] text-danger">{erros.descricao}</span> : null}
        </label>
        <div className="md:col-span-2">
          <Button type="submit" size="md" disabled={enviando}>
            {enviando ? 'Criando…' : 'Criar torneio'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
