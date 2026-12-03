import { useEffect, useState } from 'react'
import { AlertTriangle, ClipboardCheck, Download, FileSpreadsheet, ShieldCheck, TrendingUp, Users } from 'lucide-react'
import { ApiError, adminApi, relatoriosApi, type LinhaFilaApi, type LogAuditoriaApi, type PainelRelatoriosApi } from '@/lib/api'
import { BarChart, Heatmap, LineChart } from '@/components/charts'
import { Alert, Badge, Button, Card, PageHeader, Progress, Select, StatCard, TableWrap, Td, Th } from '@/components/ui'
import { ACOES_ALERTA, ROTULO_ACAO, ROTULO_PAPEL } from './auditoriaRotulos'

/**
 * Relatórios e auditoria no modo integrado (RF-07, RF-08, RF-12). CSV vem
 * da API (só ADMIN, auditado); "PDF" usa a impressão do navegador.
 */
export function RelatoriosIntegrado() {
  const [semestre, setSemestre] = useState('2026.2')
  const [painel, setPainel] = useState<PainelRelatoriosApi | null>(null)
  const [fila, setFila] = useState<LinhaFilaApi[]>([])
  const [logs, setLogs] = useState<LogAuditoriaApi[]>([])
  const [erro, setErro] = useState<string | null>(null)
  const [anonimizar, setAnonimizar] = useState(false)

  useEffect(() => {
    setPainel(null)
    relatoriosApi
      .painel(semestre)
      .then(({ painel: dados }) => setPainel(dados))
      .catch((falha) => setErro(falha instanceof ApiError ? falha.message : 'Erro ao carregar relatórios.'))
  }, [semestre])

  useEffect(() => {
    relatoriosApi.fila().then(({ fila: linhas }) => setFila(linhas)).catch(() => setFila([]))
    adminApi.auditoria(30).then(({ logs: linhas }) => setLogs(linhas)).catch(() => setLogs([]))
  }, [])

  async function exportar(tipo: 'inscritos' | 'fila' | 'ocupacao' | 'auditoria') {
    setErro(null)
    try {
      const parametros = new URLSearchParams()
      if (tipo === 'ocupacao') parametros.set('semestre', semestre)
      if (anonimizar && (tipo === 'inscritos' || tipo === 'fila')) parametros.set('anonimizar', 'true')
      await relatoriosApi.exportar(tipo, parametros.toString())
      setLogs((await adminApi.auditoria(30)).logs)
    } catch (falha) {
      setErro(falha instanceof ApiError ? falha.message : 'Não foi possível exportar.')
    }
  }

  const i = painel?.indicadores

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administração · dados"
        title="Relatórios e auditoria"
        description="Indicadores de inscrição e ocupação calculados a partir da base, fila de espera e histórico de ações da plataforma."
        actions={
          <>
            <label
              className="flex h-10 items-center gap-2 rounded-xl border border-ink-200 bg-white px-3 text-[11px] font-medium text-ink-600"
              title="Mascara nome e matrícula nas exportações de inscritos e fila"
            >
              <input
                type="checkbox"
                checked={anonimizar}
                onChange={(event) => setAnonimizar(event.target.checked)}
                className="h-3.5 w-3.5 rounded border-ink-300 text-brand-700 focus:ring-brand-500"
              />
              Anonimizar dados
            </label>
            <Select aria-label="Semestre do relatório" value={semestre} onChange={(event) => setSemestre(event.target.value)} className="h-10 w-[130px] text-[12px]">
              <option value="2026.2">2026.2</option>
              <option value="2026.1">2026.1</option>
            </Select>
            <Button variant="secondary" size="md" icon={FileSpreadsheet} onClick={() => exportar('inscritos')}>
              Inscritos (CSV)
            </Button>
            <Button variant="secondary" size="md" icon={FileSpreadsheet} onClick={() => exportar('ocupacao')}>
              Ocupação (CSV)
            </Button>
            <Button size="md" icon={Download} onClick={() => window.print()}>
              Exportar PDF
            </Button>
          </>
        }
      />

      {erro ? <Alert tone="danger" icon={AlertTriangle} title={erro} /> : null}

      {!painel || !i ? (
        <Card className="p-8 text-center text-[13px] text-ink-400">Carregando relatórios…</Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard icon={ClipboardCheck} label="Inscrições no semestre" value={i.inscricoes} tone="green" hint="Exceto canceladas" />
            <StatCard icon={TrendingUp} label="Ocupação média" value={`${i.ocupacaoMedia}%`} tone="lime" hint={`${i.turmasAtivas} turmas ativas`} />
            <StatCard icon={AlertTriangle} label="Turmas lotadas" value={i.turmasLotadas} hint={`${i.alertasFrequencia} aluno(s) com alerta de frequência`} tone="amber" />
            <StatCard icon={Users} label="Fila de espera" value={i.fila} hint="Pessoas aguardando vaga" tone="blue" />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <p className="eyebrow">Modalidades</p>
              <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Inscritos por modalidade</h2>
              <BarChart data={painel.inscritosPorModalidade} className="mt-5" height={200} />
            </Card>
            <Card className="p-5">
              <p className="eyebrow">Evolução</p>
              <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Inscrições acumuladas no semestre</h2>
              {painel.evolucao.length >= 2 ? <LineChart data={painel.evolucao} className="mt-6" /> : <p className="mt-6 text-[12px] text-ink-400">Dados insuficientes.</p>}
            </Card>
          </div>

          <Card className="p-5">
            <p className="eyebrow">Espaços esportivos</p>
            <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Ocupação das turmas por dia e horário de início</h2>
            <Heatmap
              rows={painel.mapaOcupacao.linhas.map((linha) => linha.dia)}
              columns={painel.mapaOcupacao.colunas}
              values={painel.mapaOcupacao.linhas.map((linha) => linha.valores)}
              className="mt-5"
            />
          </Card>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">Ocupação por faixa e por espaço</h2>
              <div className="mt-4 space-y-3">
                {painel.ocupacaoPorHorario.map((item) => (
                  <Progress key={item.label} value={item.value} label={`${item.label} · ${item.value}%`} tone={item.value >= 90 ? 'red' : item.value >= 75 ? 'amber' : 'brand'} size="sm" />
                ))}
              </div>
              <div className="mt-5 space-y-2 border-t border-ink-100 pt-4">
                {painel.ocupacaoPorEspaco.map((item) => (
                  <div key={item.local} className="flex items-center justify-between text-[12px]">
                    <span className="text-ink-600">
                      {item.local} <span className="text-ink-400">· {item.turmas} turma(s)</span>
                    </span>
                    <span className="font-semibold text-ink-800 tabular">{item.percentual}%</span>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="font-display text-lg font-bold tracking-tight text-ink-950">Resumo executivo</h2>
              <div className="mt-4 space-y-3 text-[12px]">
                {[
                  { label: 'Modalidade mais procurada', value: painel.resumo.modalidadeMaisProcurada ? `${painel.resumo.modalidadeMaisProcurada.label} · ${painel.resumo.modalidadeMaisProcurada.value} inscritos` : '—' },
                  { label: 'Maior ocupação', value: painel.resumo.maiorOcupacao ? `${painel.resumo.maiorOcupacao.label} · ${painel.resumo.maiorOcupacao.value}%` : '—' },
                  { label: 'Turmas com fila', value: painel.resumo.turmasComFila.join(', ') || 'Nenhuma' },
                  { label: 'Pendências', value: `${i.pendencias.inscricoes} inscrições · ${i.pendencias.equipes} equipes em torneios` },
                  { label: 'Atléticas ativas', value: String(i.atleticasAtivas) },
                ].map((item) => (
                  <div key={item.label} className="flex items-start justify-between gap-3 border-b border-ink-100 pb-2.5 last:border-0 last:pb-0">
                    <span className="text-ink-400">{item.label}</span>
                    <span className="text-right font-medium text-ink-800">{item.value}</span>
                  </div>
                ))}
              </div>
              <Alert tone="info" className="mt-4" title="Exportação restrita e auditada (RF-08.3)">
                Só a coordenação exporta. Cada arquivo gerado fica registrado abaixo, no log de auditoria.
              </Alert>
            </Card>
          </div>
        </>
      )}

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-5">
          <div>
            <p className="eyebrow">RF-07.3</p>
            <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Fila de espera</h2>
          </div>
          <Button variant="ghost" size="sm" iconRight={Download} onClick={() => exportar('fila')}>
            Exportar fila
          </Button>
        </div>
        <TableWrap className="rounded-none border-0 shadow-none">
          <thead>
            <tr>
              <Th>Turma</Th>
              <Th>Posição</Th>
              <Th>Aluno</Th>
              <Th>Espera</Th>
            </tr>
          </thead>
          <tbody>
            {fila.map((linha) => (
              <tr key={`${linha.turma}-${linha.matricula}`} className="border-b border-ink-100 last:border-0">
                <Td className="font-medium text-ink-900">
                  {linha.modalidade} · {linha.turma}
                </Td>
                <Td className="tabular">{linha.posicao}º</Td>
                <Td>
                  {linha.aluno} <span className="text-[10px] text-ink-400">{linha.matricula}</span>
                </Td>
                <Td className="text-ink-500">{linha.esperaDias} dia(s)</Td>
              </tr>
            ))}
            {!fila.length ? (
              <tr>
                <Td className="text-ink-400">Ninguém na fila.</Td>
              </tr>
            ) : null}
          </tbody>
        </TableWrap>
      </Card>

      <div id="auditoria">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 p-5">
            <div>
              <p className="eyebrow">Auditoria</p>
              <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-ink-950">Log de ações (últimas 30)</h2>
            </div>
            <Button variant="ghost" size="sm" iconRight={Download} onClick={() => exportar('auditoria')}>
              Exportar log
            </Button>
          </div>
          <TableWrap className="rounded-none border-0 shadow-none">
            <thead>
              <tr>
                <Th>Data</Th>
                <Th>Usuário</Th>
                <Th>Perfil</Th>
                <Th>Ação</Th>
                <Th>Entidade</Th>
                <Th>IP</Th>
                <Th>Status</Th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-ink-100 last:border-0">
                  <Td className="whitespace-nowrap text-[11px] text-ink-400">{new Date(log.criadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Td>
                  <Td className="font-medium text-ink-900">{log.usuario?.nome ?? 'Anônimo'}</Td>
                  <Td>{log.usuario ? ROTULO_PAPEL[log.usuario.papel] : '—'}</Td>
                  <Td>{ROTULO_ACAO[log.acao] ?? log.acao}</Td>
                  <Td className="text-ink-500">{log.entidade}</Td>
                  <Td className="text-[11px] text-ink-400 tabular">{log.ip ?? '—'}</Td>
                  <Td>
                    <Badge tone={ACOES_ALERTA.has(log.acao) ? 'amber' : 'green'}>{ACOES_ALERTA.has(log.acao) ? 'Atenção' : 'Sucesso'}</Badge>
                  </Td>
                </tr>
              ))}
            </tbody>
          </TableWrap>
        </Card>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-ink-200 bg-white px-4 py-3 text-[11px] text-ink-400">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden />
        Dados pessoais tratados conforme a LGPD: relatórios mostram nome e matrícula, nunca CPF. Ao compartilhar
        inscritos ou fila fora da coordenação, marque <strong className="font-semibold text-ink-600">Anonimizar dados</strong>.
        Logs não guardam senhas, tokens nem códigos.
      </div>
    </div>
  )
}
