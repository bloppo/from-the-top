import MaterialControls from './MaterialControls'
import type { MaterialProfile } from './types'
import TabControls from './TabControls'
import type { DevelopmentSettings, TabSettings } from './types'

type Props = { material:MaterialProfile, setMaterial:(m:MaterialProfile) => void, tabs:TabSettings, setTabs:(settings:TabSettings) => void, settings: DevelopmentSettings, change: (value:DevelopmentSettings) => void }

export default function FlatPanelControls({settings,change,tabs,setTabs,material,setMaterial}: Props) {
  return <><fieldset className="grid grid-cols-2 gap-2 border-b border-slate-200 pb-4 text-xs">
    <legend className="mb-2 text-sm font-semibold">Display</legend>
    {(['grid','labels','dimensions','angles','neighbors','folds'] as const).map(key =>
      <label key={key} className="flex items-center gap-1 capitalize">
        <input type="checkbox" checked={settings[key]} onChange={e => change({...settings,[key]:e.target.checked})}/>
        {key}
      </label>)}
  </fieldset>
    <TabControls settings={tabs} change={setTabs}/>
    <MaterialControls material={material} change={setMaterial} tabsEnabled={tabs.enabled}/>
  </>
}
