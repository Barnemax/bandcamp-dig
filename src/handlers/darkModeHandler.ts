import type { Settings } from '../shared/types'
import { storage } from '#imports'
import { StorageKeys } from '../shared/storageKeys'

export class DarkModeHandler {
  public isDarkModeApplied: boolean = false
  constructor() {
    this.applyDarkModePreference()
  }

  public async applyDarkModePreference(): Promise<void> {
    try {
      const userSettings: Settings | null = await storage.getItem(StorageKeys.userSettings)
      if (
        typeof userSettings === 'object'
        && userSettings !== null
        && StorageKeys.userSettingsDarkModePreferenceFeature in userSettings
        && (userSettings as Settings)[StorageKeys.userSettingsDarkModePreferenceFeature]
      ) {
        this.isDarkModeApplied = true
        document.documentElement.classList.add('dark-mode')

        // Add dark mode css file
        const link = document.createElement('link')
        link.rel = 'stylesheet'
        link.href = browser.runtime.getURL('/dark-mode.css')
        document.head.appendChild(link)
      }
    }
    catch (error) {
      console.error('Error applying dark mode preference from storage', error)
    }
  }

  public applyWebComponentsDarkTheme(): void {
    // Bandcamp's web components (menu-bar, page-footer...) ship their own dark theme under [data-theme=dark],
    // scoped to their shadow root. Flagging the shadow root's top-level wrapper(s) switches every descendant,
    // pop-ups and dialogs included, to Bandcamp's native dark tokens. Vue doesn't manage this attribute, so
    // re-renders keep it.
    for (const host of document.querySelectorAll('menu-bar, page-footer')) {
      const root = host.shadowRoot
      if (!root) {
        continue
      }

      for (const child of root.children) {
        if (child.tagName !== 'STYLE') {
          child.setAttribute('data-theme', 'dark')
        }
      }
    }

    // We enable the body whether or not there is the menu bar (404 error for example)
    document.body.classList.add('header-loaded')
  }
}
