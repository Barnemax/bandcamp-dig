import type { Settings } from '../shared/types'
import { storage } from '#imports'
import { ArtistWatchHandler } from '../handlers/artistWatchHandler'
import { DarkModeHandler } from '../handlers/darkModeHandler'
import { NewReleaseHandler } from '../handlers/newReleaseHandler'
import { PlaylistHandler } from '../handlers/playlistHandler'
import { ProfileStatisticsHandler } from '../handlers/profileStatisticsHandler'
import { CronTasks } from '../services/cronTasks'
import { shouldLoadExtensionFeatures } from '../shared/pageDetection'
import { DEFAULT_SETTINGS, StorageKeys } from '../shared/storageKeys'

export default defineContentScript({
  matches: ['*://*.bandcamp.com/*'],
  runAt: 'document_start',
  main() {
    // Apply dark mode as early as possible
    const darkModeHandler = new DarkModeHandler()

    window.addEventListener('load', async () => {
      // Web components (menu bar, footer) are shadow DOM: switch them to Bandcamp's native dark theme after load
      if (darkModeHandler.isDarkModeApplied) {
        darkModeHandler.applyWebComponentsDarkTheme()
      }

      if (shouldLoadExtensionFeatures() === false) {
        return
      }

      const { BandcampDomHandler } = await import('../handlers/bandcampDomHandler')

      const stored = await storage.getItem(StorageKeys.userSettings)

      let userSettings: Settings

      if (typeof stored !== 'object' || stored === null) {
        userSettings = { ...DEFAULT_SETTINGS }
      }
      else {
        // Merge stored settings with defaults, only accepting known keys
        const knownKeys = Object.keys(DEFAULT_SETTINGS) as Array<keyof Settings>
        const filtered = Object.fromEntries(
          knownKeys
            .filter(k => k in (stored as object))
            .map(k => [k, (stored as Settings)[k]]),
        ) as Partial<Settings>
        userSettings = { ...DEFAULT_SETTINGS, ...filtered }
      }

      const bandcampDomHandler = new BandcampDomHandler()
      const cronTasks = new CronTasks(bandcampDomHandler)

      let profileStatisticsHandlerInstance = null
      let playlistHandler = null
      let newReleaseHandler = null
      let artistWatchHandler = null

      if (userSettings[StorageKeys.userSettingsProfileStatisticsFeature]) {
        profileStatisticsHandlerInstance = new ProfileStatisticsHandler(bandcampDomHandler)
      }

      if (userSettings[StorageKeys.userSettingsPlaylistFeature]) {
        playlistHandler = new PlaylistHandler(bandcampDomHandler)
      }

      if (userSettings[StorageKeys.userSettingsNewReleaseFeature]) {
        newReleaseHandler = new NewReleaseHandler(bandcampDomHandler)
        artistWatchHandler = new ArtistWatchHandler(bandcampDomHandler)
      }

      const handlers = [
        playlistHandler,
        newReleaseHandler,
        artistWatchHandler,
        profileStatisticsHandlerInstance,
        cronTasks,
      ].filter(handler => handler !== null) // Remove any null handlers

      const results = await Promise.allSettled(
        handlers
          .filter(handler => typeof handler.initStorageData === 'function')
          .map(handler => handler.initStorageData()),
      )

      for (const result of results) {
        if (result.status === 'rejected') {
          console.error('BCD: a handler failed to initialize:', result.reason)
        }
      }

      // Now storage is ready and listeners are attached
      bandcampDomHandler.start()
    })
  },
})
