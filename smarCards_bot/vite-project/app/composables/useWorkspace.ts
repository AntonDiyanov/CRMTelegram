import type { ApiError, WorkspaceData } from '~/types/crm'

export function useWorkspace() {
  const workspace = useState<WorkspaceData | null>('crm-workspace', () => null)
  const loading = useState<boolean>('crm-workspace-loading', () => false)
  const error = useState<ApiError | null>('crm-workspace-error', () => null)

  const { call } = useServerlessApi()
  const { setLanguage } = useI18n()

  const apply = (data: WorkspaceData) => {
    workspace.value = data
    if (data?.settings?.language) setLanguage(data.settings.language)
  }

  const ensureLoaded = async () => {
    if (workspace.value || loading.value) return workspace.value
    loading.value = true
    try {
      const data = await call<WorkspaceData>('getWorkspace', {})
      apply(data)
      error.value = null
      return data
    } catch (err) {
      error.value = err as ApiError
      return null
    } finally {
      loading.value = false
    }
  }

  const refresh = async () => {
    try {
      const data = await call<WorkspaceData>('getWorkspace', {})
      apply(data)
      error.value = null
      return data
    } catch (err) {
      error.value = err as ApiError
      throw err
    }
  }

  return { workspace, loading, error, ensureLoaded, refresh }
}
