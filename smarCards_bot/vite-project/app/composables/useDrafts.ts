import type { InteractionType } from '~/types/crm'

export interface NoteDraft {
  type: InteractionType
  text: string
}

const STORAGE_KEY = 'crm-note-drafts-v1'

function readAll(): Record<string, NoteDraft> {
  if (typeof window === 'undefined') return {}
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeAll(drafts: Record<string, NoteDraft>) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts))
  } catch {
    // Storage may be unavailable (private mode / quota); drafts stay best-effort.
  }
}

export function useDrafts() {
  const get = (clientId: string): NoteDraft | null => {
    if (!clientId) return null
    const draft = readAll()[clientId]
    if (!draft || typeof draft.text !== 'string') return null
    return draft
  }

  const save = (clientId: string, draft: NoteDraft) => {
    if (!clientId) return
    const all = readAll()
    all[clientId] = { type: draft.type, text: draft.text }
    writeAll(all)
  }

  const clear = (clientId: string) => {
    if (!clientId) return
    const all = readAll()
    if (!(clientId in all)) return
    delete all[clientId]
    writeAll(all)
  }

  return { get, save, clear }
}
