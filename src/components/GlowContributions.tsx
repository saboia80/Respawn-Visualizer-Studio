import type {AppShellProps} from './AppShell'
import {glowContributions} from '../glowContributions'
export default function GlowContributions({props}:{props:AppShellProps}){
 const rows=glowContributions(props.settings,props.library.snapshot.shapes)
 return <details className="glow-contributions" open><summary>Glow contributions by object</summary><p>Source chooses musical events. Target chooses one ID. Static halos and global mappings keep their own settings. Maximum can mask a weaker envelope; Base or Multi Min above zero can keep lighting on between events.</p>
 {rows.map(o=><div className="glow-contribution-row" key={o.category+o.id} data-glow-object={o.id}><strong>{o.name}</strong> · {o.type} · <code>{o.id}</code><ul><li>{o.staticText}{o.reaction!=='none'?' · '+o.reaction:''}</li><li>{o.automation}</li><li>Multi on this object: {o.multi.join('; ')||'none'}</li><li>{o.stageAutomation}</li><li>Global stage mappings: {o.global.join('; ')||'none'} · shared stage halo {o.stageRadius.toFixed(2)} px</li><li>Current preview filter: {o.stageFilter||'none'}</li><li>Original preview filter: {o.inheritedFilter||'none'}</li><li>{!o.visible?'Object hidden / not rendered':o.test?'Isolated test pulse':`Effective local halo factor ${o.effectiveGain.toFixed(3)}`}</li></ul></div>)}
 <p>These are configured contributions and live factors for the last editor scene. Existing artistic shadows, logo/text shadows, reflection and nearby overlapping halos can also look luminous. Use Locate to inspect the real scene.</p></details>
}
