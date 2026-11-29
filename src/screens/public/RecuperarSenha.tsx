import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, KeyRound, Lock, Mail } from 'lucide-react'
import { ApiError, apiHabilitada, authApi } from '@/lib/api'
import { Alert, Badge, Button, Input } from '@/components/ui'

/**
 * Recuperação de senha (RF-01.3) em duas etapas: pedir o código por e-mail e
 * redefinir com código + nova senha. A API responde igual exista ou não a
 * conta (não revela e-mails cadastrados) e, ao trocar a senha, encerra todas
 * as sessões abertas.
 */
export function RecuperarSenha() {
  const navigate = useNavigate()
  const [etapa, setEtapa] = useState<'email' | 'codigo'>('email')
  const [email, setEmail] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [mensagem, setMensagem] = useState<{ tom: 'success' | 'danger'; texto: string } | null>(null)

  function tratarErro(falha: unknown) {
    if (!(falha instanceof ApiError)) throw falha
    setErros(Object.fromEntries(Object.keys(falha.campos).map((nome) => [nome, falha.campo(nome) ?? ''])))
    setMensagem({ tom: 'danger', texto: falha.message })
  }

  async function pedirCodigo(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const valor = String(new FormData(event.currentTarget).get('email') ?? '').trim().toLowerCase()
    setErros({})
    setMensagem(null)
    if (!apiHabilitada) {
      setEmail(valor)
      setEtapa('codigo')
      return
    }
    setEnviando(true)
    try {
      const resposta = await authApi.esqueciSenha(valor)
      setEmail(valor)
      setEtapa('codigo')
      setMensagem({ tom: 'success', texto: resposta.mensagem })
    } catch (falha) {
      tratarErro(falha)
    } finally {
      setEnviando(false)
    }
  }

  async function redefinir(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const campo = (nome: string) => String(form.get(nome) ?? '')
    setErros({})
    setMensagem(null)
    if (campo('novaSenha') !== campo('confirmar')) {
      setErros({ confirmar: 'As senhas não conferem.' })
      return
    }
    if (!apiHabilitada) {
      navigate('/entrar')
      return
    }
    setEnviando(true)
    try {
      await authApi.redefinirSenha(email, campo('codigo'), campo('novaSenha'))
      navigate('/entrar?senha=redefinida')
    } catch (falha) {
      tratarErro(falha)
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div>
      <Link to="/entrar" className="inline-flex items-center gap-1.5 text-[12px] font-medium text-ink-500 hover:text-brand-700">
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Voltar para o login
      </Link>

      <div className="mt-5 flex items-center gap-2">
        <Badge tone="green">Etapa {etapa === 'email' ? 1 : 2} de 2</Badge>
        <Badge tone="outline">Recuperação de senha</Badge>
      </div>

      <span className="mt-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-100 text-brand-700">
        <KeyRound className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-ink-950">
        {etapa === 'email' ? 'Esqueceu a senha?' : 'Crie uma nova senha'}
      </h1>
      <p className="mt-2 text-[13px] leading-relaxed text-ink-500">
        {etapa === 'email'
          ? 'Informe seu e-mail institucional. Se houver uma conta, enviaremos um código de 6 dígitos.'
          : `Digite o código enviado para ${email} e escolha a nova senha.`}
      </p>

      {mensagem ? (
        <Alert
          tone={mensagem.tom}
          icon={mensagem.tom === 'success' ? CheckCircle2 : AlertTriangle}
          className="mt-5"
          title={mensagem.texto}
        />
      ) : null}

      {etapa === 'email' ? (
        <form onSubmit={pedirCodigo} className="mt-5 space-y-4" noValidate={apiHabilitada}>
          <Input
            label="E-mail institucional"
            name="email"
            type="email"
            placeholder="seu.nome@aluno.ifal.edu.br"
            icon={Mail}
            autoComplete="email"
            error={erros.email}
            required
          />
          <Button type="submit" size="lg" className="w-full justify-center" iconRight={ArrowRight} disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar código'}
          </Button>
        </form>
      ) : (
        <form onSubmit={redefinir} className="mt-5 space-y-4" noValidate={apiHabilitada}>
          <Input
            label="Código de 6 dígitos"
            name="codigo"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            error={erros.codigo}
            required
          />
          <Input
            label="Nova senha"
            name="novaSenha"
            type="password"
            icon={Lock}
            autoComplete="new-password"
            hint="Mínimo de 8 caracteres, com letra, número e caractere especial."
            error={erros.novaSenha}
            required
          />
          <Input
            label="Confirmar nova senha"
            name="confirmar"
            type="password"
            icon={Lock}
            autoComplete="new-password"
            error={erros.confirmar}
            required
          />
          <Button type="submit" size="lg" className="w-full justify-center" iconRight={ArrowRight} disabled={enviando}>
            {enviando ? 'Salvando…' : 'Redefinir senha'}
          </Button>
          <button
            type="button"
            onClick={() => setEtapa('email')}
            className="w-full text-center text-[11px] font-semibold text-brand-700 hover:text-brand-900"
          >
            Não recebeu? Pedir outro código
          </button>
        </form>
      )}

      <Alert tone="info" icon={Lock} className="mt-6" title="Por segurança">
        Ao redefinir a senha, todas as sessões abertas em outros aparelhos são encerradas.
      </Alert>
    </div>
  )
}
