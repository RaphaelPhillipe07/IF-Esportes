import { useCallback, useEffect, useState } from 'react'
import { AlertTriangle, CheckCircle2, ClipboardList, Minus, Package, Plus, ShoppingBag } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext'
import { ApiError, lojaApi, type LojaApi } from '@/lib/api'
import { Alert, Badge, Button, Card, Input, PageHeader, Select, StatCard } from '@/components/ui'

const reais = (centavos: number) => (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const STATUS_ENCOMENDA = { ABERTA: { label: 'Aberta', tom: 'green' }, FECHADA: { label: 'Fechada', tom: 'gray' }, ENTREGUE: { label: 'Entregue', tom: 'blue' } } as const
const PROXIMO = { ABERTA: 'FECHADA', FECHADA: 'ENTREGUE', ENTREGUE: null } as const

/** Loja, encomendas e materiais da atlética no modo integrado (RF-14). */
export function LojaIntegrada() {
  const { usuario } = useAuth()
  const podeCriar = usuario?.papel === 'ATLETICA'
  const [loja, setLoja] = useState<LojaApi | null>(null)
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)

  const carregar = useCallback(async () => setLoja((await lojaApi.painel()).loja), [])
  useEffect(() => {
    carregar().catch((falha) => setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Erro ao carregar a loja.' }))
  }, [carregar])

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setMensagem(null)
    try {
      await acao()
      setMensagem({ tom: 'success', texto: sucesso })
      await carregar()
      return true
    } catch (falha) {
      setMensagem({ tom: 'danger', texto: falha instanceof ApiError ? falha.message : 'Não foi possível concluir.' })
      return false
    }
  }

  function movimentar(id: string, nome: string, sinal: 1 | -1) {
    const valor = window.prompt(sinal > 0 ? `Quantas unidades de "${nome}" entraram?` : `Quantas unidades de "${nome}" saíram (venda/entrega)?`)
    const quantidade = Number(valor)
    if (!valor || !Number.isInteger(quantidade) || quantidade <= 0) return
    void executar(() => lojaApi.atualizarProduto(id, { movimento: sinal * quantidade }), 'Estoque atualizado.')
  }

  if (!loja) return <Card className="p-8 text-center text-[13px] text-ink-400">{mensagem?.texto ?? 'Carregando loja…'}</Card>
  const baixo = loja.produtos.filter((produto) => produto.estoqueBaixo).length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Atlética · Loja"
        title="Loja e estoque"
        description="Itens da atlética com alerta de estoque baixo, encomendas coletivas com personalização e materiais esportivos emprestados."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard icon={ShoppingBag} label="Itens no catálogo" value={loja.produtos.length} tone="green" />
        <StatCard icon={AlertTriangle} label="Com estoque baixo" value={baixo} tone="amber" />
        <StatCard icon={ClipboardList} label="Encomendas abertas" value={loja.encomendas.filter((item) => item.status === 'ABERTA').length} tone="blue" />
        <StatCard icon={Package} label="Materiais emprestados" value={loja.materiais.filter((item) => item.status === 'EMPRESTADO').length} tone="gray" />
      </div>

      {mensagem ? <Alert tone={mensagem.tom} icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle} title={mensagem.texto} /> : null}

      <Card className="overflow-hidden">
        <div className="border-b border-ink-100 p-5">
          <p className="eyebrow">RF-14.1</p>
          <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Itens da atlética</h2>
        </div>
        <div className="divide-y divide-ink-100">
          {loja.produtos.map((produto) => (
            <div key={produto.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
              <div>
                <p className="text-[13px] font-medium text-ink-900">{produto.nome}</p>
                <p className="text-[11px] text-ink-400">
                  {produto.categoria} · {reais(produto.precoCentavos)} · mínimo {produto.estoqueMinimo}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={produto.estoqueBaixo ? 'amber' : 'green'}>
                  {produto.estoque} em estoque{produto.estoqueBaixo ? ' · baixo' : ''}
                </Badge>
                <Button size="sm" variant="ghost" icon={Minus} aria-label={`Saída de ${produto.nome}`} onClick={() => movimentar(produto.id, produto.nome, -1)}>
                  Saída
                </Button>
                <Button size="sm" variant="ghost" icon={Plus} aria-label={`Entrada de ${produto.nome}`} onClick={() => movimentar(produto.id, produto.nome, 1)}>
                  Entrada
                </Button>
              </div>
            </div>
          ))}
        </div>
        {podeCriar ? (
          <form
            className="grid gap-2 border-t border-ink-100 p-5 md:grid-cols-6"
            onSubmit={async (event) => {
              event.preventDefault()
              const formulario = event.currentTarget
              const form = new FormData(formulario)
              const campo = (nome: string) => String(form.get(nome) ?? '').trim()
              const ok = await executar(
                () =>
                  lojaApi.criarProduto({
                    nome: campo('nome'),
                    categoria: campo('categoria'),
                    precoCentavos: Math.round(Number(campo('preco').replace(',', '.')) * 100),
                    estoque: Number(campo('estoque')),
                    estoqueMinimo: Number(campo('minimo')),
                  }),
                'Item cadastrado.',
              )
              if (ok) formulario.reset()
            }}
          >
            <Input name="nome" label="Novo item" placeholder="Boné da atlética" wrapperClassName="md:col-span-2" required />
            <Input name="categoria" label="Categoria" placeholder="Acessórios" required />
            <Input name="preco" label="Preço (R$)" inputMode="decimal" placeholder="39,90" required />
            <Input name="estoque" label="Estoque" type="number" min={0} defaultValue="0" />
            <Input name="minimo" label="Mínimo" type="number" min={0} defaultValue="5" />
            <div className="md:col-span-6">
              <Button type="submit" size="sm" icon={Plus}>
                Cadastrar item
              </Button>
            </div>
          </form>
        ) : null}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="border-b border-ink-100 p-5">
            <p className="eyebrow">RF-14.2</p>
            <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Encomendas coletivas</h2>
          </div>
          <div className="divide-y divide-ink-100">
            {loja.encomendas.map((encomenda) => {
              const proximo = PROXIMO[encomenda.status]
              return (
                <div key={encomenda.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="text-[13px] font-medium text-ink-900">
                      {encomenda.quantidade}× {encomenda.item}
                    </p>
                    <p className="text-[11px] text-ink-400">
                      {encomenda.personalizacao ?? 'Sem personalização'} · prazo {encomenda.prazo.split('-').reverse().join('/')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={STATUS_ENCOMENDA[encomenda.status].tom}>{STATUS_ENCOMENDA[encomenda.status].label}</Badge>
                    {proximo ? (
                      <Button size="sm" variant="secondary" onClick={() => executar(() => lojaApi.avancarEncomenda(encomenda.id, proximo), 'Encomenda atualizada.')}>
                        {proximo === 'FECHADA' ? 'Fechar pedido' : 'Marcar entregue'}
                      </Button>
                    ) : null}
                  </div>
                </div>
              )
            })}
          </div>
          {podeCriar && loja.produtos.length ? (
            <form
              className="grid gap-2 border-t border-ink-100 p-5 sm:grid-cols-2"
              onSubmit={async (event) => {
                event.preventDefault()
                const formulario = event.currentTarget
                const form = new FormData(formulario)
                const campo = (nome: string) => String(form.get(nome) ?? '').trim()
                const ok = await executar(
                  () =>
                    lojaApi.criarEncomenda({
                      produtoId: campo('produtoId'),
                      quantidade: Number(campo('quantidade')),
                      personalizacao: campo('personalizacao') || undefined,
                      prazo: campo('prazo'),
                    }),
                  'Encomenda registrada.',
                )
                if (ok) formulario.reset()
              }}
            >
              <Select name="produtoId" label="Item">
                {loja.produtos.map((produto) => (
                  <option key={produto.id} value={produto.id}>
                    {produto.nome}
                  </option>
                ))}
              </Select>
              <Input name="quantidade" label="Quantidade" type="number" min={1} defaultValue="10" />
              <Input name="personalizacao" label="Personalização" placeholder="Nome + número" />
              <Input name="prazo" label="Prazo" type="date" required />
              <div className="sm:col-span-2">
                <Button type="submit" size="sm" icon={Plus}>
                  Registrar encomenda
                </Button>
              </div>
            </form>
          ) : null}
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-ink-100 p-5">
            <p className="eyebrow">RF-14.3</p>
            <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Materiais esportivos</h2>
          </div>
          <div className="divide-y divide-ink-100">
            {loja.materiais.map((material) => (
              <div key={material.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <div>
                  <p className="text-[13px] font-medium text-ink-900">
                    {material.quantidade}× {material.nome}
                  </p>
                  <p className="text-[11px] text-ink-400">
                    Responsável: {material.responsavel}
                    {material.emprestadoPara ? ` · com ${material.emprestadoPara}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={material.status === 'DISPONIVEL' ? 'green' : 'amber'}>{material.status === 'DISPONIVEL' ? 'Disponível' : 'Emprestado'}</Badge>
                  {material.status === 'DISPONIVEL' ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const para = window.prompt(`Emprestar "${material.nome}" para quem (equipe ou pessoa)?`)
                        if (para) void executar(() => lojaApi.emprestar(material.id, para), 'Empréstimo registrado.')
                      }}
                    >
                      Emprestar
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => executar(() => lojaApi.devolver(material.id), 'Devolução registrada.')}>
                      Devolver
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
          {podeCriar ? (
            <form
              className="grid gap-2 border-t border-ink-100 p-5 sm:grid-cols-3"
              onSubmit={async (event) => {
                event.preventDefault()
                const formulario = event.currentTarget
                const form = new FormData(formulario)
                const campo = (nome: string) => String(form.get(nome) ?? '').trim()
                const ok = await executar(
                  () => lojaApi.criarMaterial({ nome: campo('nome'), quantidade: Number(campo('quantidade')), responsavel: campo('responsavel') }),
                  'Material cadastrado.',
                )
                if (ok) formulario.reset()
              }}
            >
              <Input name="nome" label="Material" placeholder="Cones" required />
              <Input name="quantidade" label="Quantidade" type="number" min={1} defaultValue="1" />
              <Input name="responsavel" label="Responsável" defaultValue={usuario?.nome} required />
              <div className="sm:col-span-3">
                <Button type="submit" size="sm" icon={Plus}>
                  Cadastrar material
                </Button>
              </div>
            </form>
          ) : null}
        </Card>
      </div>
    </div>
  )
}
