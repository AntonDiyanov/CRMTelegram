let toastTimer: ReturnType<typeof setTimeout> | undefined

export function useCrmToast() {
  const message = useState<string>('crm-toast-message', () => '')

  const show = (text: string) => {
    message.value = text
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(() => {
      message.value = ''
    }, 2200)
  }

  const hide = () => {
    if (toastTimer) clearTimeout(toastTimer)
    message.value = ''
  }

  return { message, show, hide }
}
