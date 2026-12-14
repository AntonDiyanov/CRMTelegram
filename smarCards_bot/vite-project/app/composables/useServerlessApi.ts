import type { ApiError } from '~/types/crm'

interface TelegramServerlessLike {
  call: (
    name: string,
    input: Record<string, unknown>,
    callback: (err: unknown, result: unknown) => void
  ) => void
}

interface TelegramWebAppLike {
  Serverless?: TelegramServerlessLike
}

export interface CallOptions {
  onError?: (error: ApiError) => void
}

function getWebApp(): TelegramWebAppLike | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as unknown as { Telegram?: { WebApp?: TelegramWebAppLike } }).Telegram?.WebApp
}

function toApiError(err: unknown): ApiError {
  if (err && typeof err === 'object') {
    const e = err as {
      message?: string
      type?: string
      parameters?: { code?: string, field?: string }
    }
    const error: ApiError = {
      code: e.parameters?.code ?? 'INTERNAL',
      message: e.message ?? 'Error',
      type: e.type ?? 'INTERNAL'
    }
    if (e.parameters?.field) error.field = e.parameters.field
    return error
  }
  return { code: 'INTERNAL', message: String(err), type: 'INTERNAL' }
}

export function useServerlessApi() {
  const call = <T>(
    name: string,
    input: Record<string, unknown> = {},
    options: CallOptions = {}
  ): Promise<T> => {
    return new Promise<T>((resolve, reject) => {
      const serverless = getWebApp()?.Serverless
      if (!serverless || typeof serverless.call !== 'function') {
        const error: ApiError = {
          code: 'UNAVAILABLE',
          message: 'Telegram Serverless is unavailable',
          type: 'CLIENT'
        }
        options.onError?.(error)
        reject(error)
        return
      }
      serverless.call(name, input, (err, result) => {
        if (err) {
          const error = toApiError(err)
          options.onError?.(error)
          reject(error)
          return
        }
        resolve(result as T)
      })
    })
  }

  return { call }
}
