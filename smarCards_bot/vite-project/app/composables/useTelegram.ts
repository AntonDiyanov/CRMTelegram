interface BottomButtonLike {
  isVisible?: boolean
  isActive?: boolean
  isProgressVisible?: boolean
  show?: () => void
  hide?: () => void
  enable?: () => void
  disable?: () => void
  showProgress?: (leaveActive?: boolean) => void
  hideProgress?: () => void
  setText?: (text: string) => void
  setParams?: (params: Record<string, unknown>) => void
  onClick?: (callback: () => void) => void
  offClick?: (callback: () => void) => void
}

interface TelegramBackButtonLike {
  show?: () => void
  hide?: () => void
}

interface TelegramSettingsButtonLike {
  show?: () => void
  hide?: () => void
}

interface HapticFeedbackLike {
  impactOccurred?: (
    style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft'
  ) => void
  notificationOccurred?: (type: 'error' | 'success' | 'warning') => void
  selectionChanged?: () => void
}

export interface TelegramWebAppLike {
  initData?: string
  platform?: string
  version?: string
  colorScheme?: string
  isVersionAtLeast?: (version: string) => boolean
  ready?: () => void
  expand?: () => void
  onEvent?: (event: string, handler: () => void) => void
  offEvent?: (event: string, handler: () => void) => void
  BackButton?: TelegramBackButtonLike
  SettingsButton?: TelegramSettingsButtonLike
  MainButton?: BottomButtonLike
  SecondaryButton?: BottomButtonLike
  HapticFeedback?: HapticFeedbackLike
  showConfirm?: (
    message: string,
    callback?: (confirmed: boolean) => void
  ) => void
  showAlert?: (message: string, callback?: () => void) => void
  showPopup?: (
    params: Record<string, unknown>,
    callback?: (id?: string) => void
  ) => void
  setHeaderColor?: (color: string) => void
  setBackgroundColor?: (color: string) => void
  setBottomBarColor?: (color: string) => void
  enableClosingConfirmation?: () => void
  disableClosingConfirmation?: () => void
  isVerticalSwipesEnabled?: boolean
  enableVerticalSwipes?: () => void
  disableVerticalSwipes?: () => void
}

export function getWebApp(): TelegramWebAppLike | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as unknown as { Telegram?: { WebApp?: TelegramWebAppLike } })
    .Telegram?.WebApp
}

export function isTelegramAvailable(): boolean {
  const webApp = getWebApp()
  if (!webApp) return false
  if (webApp.initData) return true
  return Boolean(webApp.platform && webApp.platform !== 'unknown')
}

export function useTelegram() {
  const colorMode = useColorMode()
  const telegramAvailable = useState<boolean>('crm-telegram-available', () =>
    isTelegramAvailable()
  )

  const applyTheme = () => {
    const webApp = getWebApp()
    if (!webApp?.colorScheme) return
    colorMode.preference = webApp.colorScheme === 'dark' ? 'dark' : 'light'
  }

  const initTelegram = () => {
    const webApp = getWebApp()
    telegramAvailable.value = isTelegramAvailable()
    if (!webApp) return
    try {
      webApp.ready?.()
      webApp.expand?.()
    } catch {
      // Graceful fallback outside Telegram.
    }
    applyTheme()
    webApp.onEvent?.('themeChanged', applyTheme)
  }

  const showBackButton = (handler: () => void) => {
    const webApp = getWebApp()
    if (!webApp?.BackButton) return () => {}
    webApp.onEvent?.('backButtonClicked', handler)
    webApp.BackButton.show?.()
    return () => {
      webApp.offEvent?.('backButtonClicked', handler)
      webApp.BackButton?.hide?.()
    }
  }

  const showSettingsButton = (handler: () => void) => {
    const webApp = getWebApp()
    if (!webApp?.SettingsButton) return () => {}
    webApp.onEvent?.('settingsButtonClicked', handler)
    webApp.SettingsButton.show?.()
    return () => {
      webApp.offEvent?.('settingsButtonClicked', handler)
      webApp.SettingsButton?.hide?.()
    }
  }

  const hapticImpact = (
    style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft' = 'light'
  ) => {
    try {
      getWebApp()?.HapticFeedback?.impactOccurred?.(style)
    } catch {
      // Ignore haptic failures.
    }
  }

  const hapticNotification = (type: 'error' | 'success' | 'warning') => {
    try {
      getWebApp()?.HapticFeedback?.notificationOccurred?.(type)
    } catch {
      // Ignore haptic failures.
    }
  }

  const hapticSelection = () => {
    try {
      getWebApp()?.HapticFeedback?.selectionChanged?.()
    } catch {
      // Ignore haptic failures.
    }
  }

  const showConfirm = (message: string): Promise<boolean> => {
    const webApp = getWebApp()
    if (webApp?.showConfirm) {
      return new Promise<boolean>((resolve) => {
        try {
          webApp.showConfirm?.(message, confirmed =>
            resolve(Boolean(confirmed))
          )
        } catch {
          resolve(
            typeof window !== 'undefined' ? window.confirm(message) : false
          )
        }
      })
    }
    if (typeof window !== 'undefined')
      return Promise.resolve(window.confirm(message))
    return Promise.resolve(false)
  }

  return {
    telegramAvailable,
    getWebApp,
    initTelegram,
    applyTheme,
    showBackButton,
    showSettingsButton,
    hapticImpact,
    hapticNotification,
    hapticSelection,
    showConfirm,
    isTelegramAvailable
  }
}
