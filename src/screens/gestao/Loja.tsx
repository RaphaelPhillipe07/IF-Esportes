import { AlertTriangle, ClipboardList, Package, ShoppingBag } from 'lucide-react'
import { encomendasAtletica, produtosAtletica } from '@/data/mock'
import { Badge, Card, PageHeader, StatCard } from '@/components/ui'
import { apiHabilitada } from '@/lib/api'
import { LojaIntegrada } from './LojaIntegrada'

const encomendaTone: Record<string, 'green' | 'gray' | 'blue'> = {
  Aberta: 'blue',
  Fechada: 'gray',
  Entregue: 'green',
}

export function Loja() {
  return apiHabilitada ? <LojaIntegrada /> : <LojaPrototipo />
}

/** Versão do protótipo (GitHub Pages), com os dados de src/data/mock.ts. */
function LojaPrototipo() {
  const estoqueBaixo = produtosAtletica.filter((produto) => produto.estoque <= produto.minimo).length
  const encomendasAbertas = encomendasAtletica.filter((encomenda) => encomenda.status === 'Aberta').length

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Atlética · Loja"
        title="Loja e estoque"
        description="Controle dos itens da atlética — camisas, canecas e materiais — e das encomendas coletivas com personalização."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard icon={ShoppingBag} label="Itens no catálogo" value={produtosAtletica.length} tone="green" />
        <StatCard icon={AlertTriangle} label="Com estoque baixo" value={estoqueBaixo} tone="amber" />
        <StatCard icon={ClipboardList} label="Encomendas abertas" value={encomendasAbertas} tone="blue" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <div className="p-5">
            <p className="eyebrow">Estoque</p>
            <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Itens da atlética</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-ink-200 bg-ink-50/60 text-[10px] uppercase tracking-wider text-ink-400">
                  <th className="px-5 py-3 font-semibold">Item</th>
                  <th className="px-3 py-3 font-semibold">Categoria</th>
                  <th className="px-3 py-3 font-semibold">Preço</th>
                  <th className="px-3 py-3 text-right font-semibold">Estoque</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {produtosAtletica.map((produto) => {
                  const baixo = produto.estoque <= produto.minimo
                  return (
                    <tr key={produto.id} className="border-b border-ink-100 last:border-0">
                      <td className="px-5 py-3 text-[13px] font-medium text-ink-900">{produto.nome}</td>
                      <td className="px-3 py-3 text-[12px] text-ink-500">{produto.categoria}</td>
                      <td className="px-3 py-3 text-[12px] text-ink-700 tabular">{produto.preco}</td>
                      <td className="px-3 py-3 text-right text-[13px] font-semibold text-ink-800 tabular">{produto.estoque}</td>
                      <td className="px-5 py-3">
                        <Badge tone={baixo ? 'amber' : 'green'}>{baixo ? `Baixo · mín. ${produto.minimo}` : 'Em dia'}</Badge>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="eyebrow">Encomendas</p>
              <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Pedidos coletivos</h2>
            </div>
            <Package className="h-5 w-5 text-ink-300" aria-hidden />
          </div>
          <div className="mt-4 space-y-3">
            {encomendasAtletica.map((encomenda) => (
              <div key={encomenda.id} className="rounded-xl border border-ink-200/80 p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13px] font-semibold text-ink-900">{encomenda.item}</p>
                  <Badge tone={encomendaTone[encomenda.status]}>{encomenda.status}</Badge>
                </div>
                <p className="mt-1 text-[11px] text-ink-500">
                  {encomenda.quantidade} unidades
                  {encomenda.personalizacao ? ` · ${encomenda.personalizacao}` : ''}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-400">Prazo: {encomenda.prazo}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  )
}
