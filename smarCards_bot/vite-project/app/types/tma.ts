export interface NativeAction {
  label: string
  icon?: string
  disabled?: boolean
  loading?: boolean
  onClick: () => unknown
}
