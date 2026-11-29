/**
 * Erro de negócio/HTTP. Os services lançam `AppError` e o middleware de erros
 * (src/middlewares/erros.ts) converte para a resposta JSON padrão:
 *
 *   { "erro": { "codigo": "TURMA_LOTADA", "mensagem": "…", "campos"?: {…} } }
 *
 * `codigo` é estável (o front decide o que fazer por ele); `mensagem` é para
 * exibir ao usuário.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly codigo: string,
    mensagem: string,
    public readonly campos?: Record<string, string[]>,
  ) {
    super(mensagem)
    this.name = 'AppError'
  }
}

export const naoAutenticado = (mensagem = 'Faça login para continuar.') =>
  new AppError(401, 'NAO_AUTENTICADO', mensagem)

export const semPermissao = (mensagem = 'Seu perfil não tem permissão para esta ação.') =>
  new AppError(403, 'SEM_PERMISSAO', mensagem)

export const naoEncontrado = (recurso: string) =>
  new AppError(404, 'NAO_ENCONTRADO', `${recurso} não encontrado(a).`)
