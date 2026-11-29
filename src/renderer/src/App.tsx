import { useEffect, useState } from 'react'
import { helperLabel, type HelperConfig } from '../../shared/types'
import { ActivityLog } from './components/ActivityLog'
import { Bolt, Icon } from './components/controls'
import { HelperPanel } from './components/HelperPanel'
import { Home } from './components/Home'
import { Notices } from './components/Notices'
import { SettingsPanel } from './components/SettingsPanel'
import { Sheet } from './components/Sheet'
import { useAppData } from './lib/use-app-data'
import { useSheets } from './lib/use-sheets'

export default function App() {
  const data = useAppData()
  const sheets = useSheets()
  const { settings, state } = data
  const ready = settings !== null && state !== null

  return (
    <div className="app">
      <header className="titlebar">
        <div className="titlebar-brand">
          <Bolt className="titlebar-bolt" />
          Riot Companion Helper
        </div>
        <div className="titlebar-buttons">
          <button
            type="button"
            aria-label="Minimize"
            title="Minimize"
            onClick={window.api.minimize}
          >
            <Icon name="minimize" />
          </button>
          <button
            type="button"
            className="titlebar-close"
            aria-label="Close to tray"
            title="Close to tray. The app keeps running."
            onClick={window.api.hide}
          >
            <Icon name="close" />
          </button>
        </div>
      </header>

      <main className="stage">
        {ready && (
          <>
            <Home
              settings={settings}
              state={state}
              logs={data.logs}
              behind={sheets.depth > 0}
              updateSettings={data.updateSettings}
              addHelper={data.addHelper}
              onOpen={sheets.open}
            />
            {sheets.items.map((entry, index) => {
              const behind = sheets.items.slice(index + 1).some((above) => !above.closing)
              const common = {
                level: index,
                closing: entry.closing,
                behind,
                onClose: sheets.closeTop
              }
              switch (entry.spec.kind) {
                case 'settings':
                  return (
                    <Sheet key={entry.key} title="Settings" {...common}>
                      <SettingsPanel
                        settings={settings}
                        state={state}
                        update={data.update}
                        version={data.version}
                        updateSettings={data.updateSettings}
                        addHelper={data.addHelper}
                        onOpen={sheets.open}
                      />
                    </Sheet>
                  )
                case 'activity':
                  return (
                    <Sheet key={entry.key} title="Activity" {...common}>
                      <ActivityLog logs={data.logs} />
                    </Sheet>
                  )
                case 'helper': {
                  const { id } = entry.spec
                  return (
                    <HelperSheet
                      key={entry.key}
                      helper={settings.helpers.find((h) => h.id === id)}
                      {...common}
                      data={data}
                      onRemoved={sheets.closeTop}
                    />
                  )
                }
              }
            })}
          </>
        )}
        <Notices
          update={data.update}
          saveError={data.saveError}
          showUpdate={sheets.depth === 0}
          onDismissError={data.dismissSaveError}
        />
      </main>
    </div>
  )
}

/** The editor sheet for one app. Keeps showing the last known app while it closes after removal. */
function HelperSheet({
  helper,
  data,
  onRemoved,
  ...sheet
}: {
  helper: HelperConfig | undefined
  data: ReturnType<typeof useAppData>
  onRemoved: () => void
  level: number
  closing: boolean
  behind: boolean
  onClose: () => void
}) {
  const [shown, setShown] = useState(helper)
  useEffect(() => {
    if (helper) setShown(helper)
  }, [helper])

  const current = helper ?? shown
  if (!current || !data.settings) return null

  return (
    <Sheet title={helperLabel(current)} {...sheet}>
      <HelperPanel
        helper={current}
        settings={data.settings}
        running={data.state?.helpersRunning[current.id] ?? false}
        onChange={(patch) => data.updateHelper(current.id, patch)}
        onRemove={() => {
          onRemoved()
          data.removeHelper(current.id)
        }}
      />
    </Sheet>
  )
}
