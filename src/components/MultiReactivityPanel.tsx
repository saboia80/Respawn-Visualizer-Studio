import { audioDiagnostics } from '../useAudioResponse'
import { glowTargetsObject, glowIsolationTest } from '../glowAutomation'
import { useEffect, useState } from 'react'
import type { AppShellProps } from './AppShell'
import {
  destinationOptions,
  destinationInfo,
  createBinding,
  MAX_BINDINGS,
  multiRuntime,
  routingRuntime,
  highlightTarget,
  syncLegacy,
  targetKey,
} from '../multiReactivity'
import type { Binding, Source } from '../multiReactivity'

const labels: Record<Source, string> = {
  sub: 'Sub Bass',
  bass: 'Bass',
  lowmid: 'Low Mid',
  mid: 'Mid',
  highmid: 'High Mid',
  treble: 'Treble',
  rms: 'RMS energy',
  beat: 'Detected Beats',
  drop: 'Confirmed Drops',
  custom: 'Custom Markers',
  grid: 'BPM Grid (timing)',
}

export function showRoutingEditor(route: string) {
  window.history.pushState(null, '', '/' + route)
  window.dispatchEvent(new PopStateEvent('popstate'))
  window.dispatchEvent(new Event('respawn-routing-open'))
}

export default function MultiReactivityPanel({ props }: { props: AppShellProps }) {
  const [, refresh] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => refresh((x) => x + 1), 100)
    return () => clearInterval(timer)
  }, [])

  const c = props.settings.audioStudio
  const rows = syncLegacy(props.settings.multiReactivity.bindings, c)
  const options = destinationOptions(props.settings, props.library.snapshot.shapes, props.library.snapshot.route)

  const selected = props.routingSelection
  const objectId = selected?.slice(selected.indexOf(':') + 1) || ''
  const isMedia = selected?.startsWith('media:')
  const layer = props.settings.scene.layers.find((l) => l.id === objectId)
  const shape = props.library.snapshot.shapes.find((s) => s.id === objectId)
  const objectExists = selected ? Boolean(isMedia ? shape : layer) : true

  const objectOptions = options.filter((o) =>
    isMedia ? o.shapeId === objectId : o.layerId === objectId && !!objectId,
  )

  const change = (id: string, patch: Partial<Binding>) =>
    props.onSetting((s) => {
      const list = syncLegacy(s.multiReactivity.bindings, s.audioStudio).map((b) =>
        b.id === id ? { ...b, ...patch } : b,
      )
      const b = list.find((x) => x.id === id)!
      const audio = b.legacy
        ? {
            ...s.audioStudio,
            enabled: b.enabled,
            source: b.source,
            destination: b.target === 'composition.glow' ? ('glow' as const) : ('brightness' as const),
            sensitivity: b.sensitivity,
            threshold: b.threshold,
            min: b.min,
            max: b.max,
            attack: b.attack,
            release: b.release,
            invert: b.invert,
          }
        : s.audioStudio
      return { ...s, audioStudio: audio, multiReactivity: { version: 1, bindings: list } }
    })

  const add = (copy?: Binding) =>
    props.onSetting((s) => {
      const list = syncLegacy(s.multiReactivity.bindings, s.audioStudio)
      const o = objectOptions[0]
      return list.length >= MAX_BINDINGS
        ? s
        : {
            ...s,
            multiReactivity: {
              version: 1,
              bindings: [
                ...list,
                copy
                  ? { ...copy, id: crypto.randomUUID(), legacy: false }
                  : o
                    ? { ...createBinding(), target: o.target, shapeId: o.shapeId, layerId: o.layerId }
                    : createBinding(),
              ],
            },
          }
    })

  const remove = (b: Binding) => {
    routingRuntime.tests.delete(b.id)
    props.onSetting((s) => ({
      ...s,
      audioStudio: b.legacy ? { ...s.audioStudio, enabled: false } : s.audioStudio,
      multiReactivity: {
        version: 1,
        bindings: syncLegacy(s.multiReactivity.bindings, s.audioStudio).filter((x) => x.id !== b.id),
      },
    }))
  }

  const number = (
    b: Binding,
    key: 'sensitivity' | 'threshold' | 'min' | 'max' | 'attack' | 'release',
    label: string,
    max = 10,
  ) => (
    <label key={key} className="multi-field">
      <span>{label}</span>
      <input
        aria-label={`Mapping ${label}`}
        type="number"
        min={0}
        max={max}
        step="0.01"
        value={b[key]}
        onChange={(e) => {
          const value = Math.max(0, Math.min(max, +e.target.value || 0))
          change(
            b.id,
            key === 'min'
              ? { min: value, max: Math.max(value, b.max) }
              : key === 'max'
                ? { max: value, min: Math.min(value, b.min) }
                : { [key]: value },
          )
        }}
      />
    </label>
  )

  const selectObject = (id: string) => props.onRoutingSelection?.(id)
  const activeAudio = !!props.library.snapshot.slots.audio && props.playing

  return (
    <section className="card multi-reactivity">
      <div className="multi-heading">
        <div className="multi-heading-title">
          <span className="multi-kicker">AUDIO ROUTING</span>
          <h2>Multi-Reactivity</h2>
        </div>
        <div className="multi-heading-actions">
          <span className="multi-counter">{rows.length} / {MAX_BINDINGS}</span>
          <button
            className="multi-primary-btn"
            type="button"
            onClick={() => add()}
            disabled={rows.length >= MAX_BINDINGS || (!!selected && !objectExists)}
          >
            ＋ Add mapping
          </button>
        </div>
      </div>

      <div className={`routing-object-picker ${selected && !isMedia && layer ? 'is-2d-selected' : ''}`}>
        <div className="routing-section-head">
          <h3>Scene object target</h3>
          {selected && (
            <span className="routing-scope-badge">
              {isMedia ? 'MEDIA SHAPE' : layer ? `2D · ${layer.type.toUpperCase()}` : 'MISSING'}
            </span>
          )}
        </div>

        <label className="multi-field">
          <span>Selected object</span>
          <select
            aria-label="Routing object"
            value={selected || ''}
            onChange={(e) => selectObject(e.target.value)}
          >
            <option value="">Composition / legacy global</option>
            {selected && !objectExists && (
              <option value={selected} disabled>
                Object missing · {objectId}
              </option>
            )}
            {props.settings.scene.layers.map((l) => (
              <option key={l.id} value={'layer:' + l.id}>
                {l.name || l.type} · {l.id}
              </option>
            ))}
            {props.library.snapshot.shapes.map((s) => (
              <option key={s.id} value={'media:' + s.id}>
                {s.name} · {s.id}
              </option>
            ))}
          </select>
        </label>

        {selected && (
          <div className="routing-selected-summary">
            <b>{isMedia ? shape?.name || 'Media Shape' : layer?.name || layer?.type || '2D Object'}</b>
            <span>
              {isMedia ? shape?.shape : layer?.type} · <code>{objectId}</code>
              {!objectExists && ' · Object missing'}
            </span>
          </div>
        )}

        {selected && !isMedia && layer && (
          <div className="routing-2d-controls">
            <label className="multi-field">
              <span>2D object name</span>
              <input
                aria-label="Routing object name"
                maxLength={160}
                value={layer.name || layer.type}
                onChange={(e) =>
                  props.onSetting((s) => ({
                    ...s,
                    scene: {
                      ...s.scene,
                      layers: s.scene.layers.map((l) => (l.id === objectId ? { ...l, name: e.target.value } : l)),
                    },
                  }))
                }
              />
            </label>
            <div className="routing-2d-toggles">
              <label className="routing-check">
                <input
                  aria-label="Routing object visible"
                  type="checkbox"
                  checked={layer.visible !== false}
                  onChange={(e) =>
                    props.onSetting((s) => ({
                      ...s,
                      scene: {
                        ...s.scene,
                        layers: s.scene.layers.map((l) =>
                          l.id === objectId ? { ...l, visible: e.target.checked } : l,
                        ),
                      },
                    }))
                  }
                />
                <span>Visible in scene</span>
              </label>
              <label className="routing-check">
                <input
                  aria-label="Routing static glow"
                  type="checkbox"
                  checked={layer.staticGlow !== false}
                  onChange={(e) =>
                    props.onSetting((s) => ({
                      ...s,
                      scene: {
                        ...s.scene,
                        layers: s.scene.layers.map((l) =>
                          l.id === objectId ? { ...l, staticGlow: e.target.checked } : l,
                        ),
                      },
                    }))
                  }
                />
                <span>Static glow</span>
              </label>
            </div>
          </div>
        )}

        <p className="routing-help">
          Select an object in Layers or here, then <strong>Add mapping</strong> to bind a musical source to a property. IDs survive renaming; missing objects stay disconnected until reconnected.
        </p>
      </div>

      <details className="routing-guide">
        <summary>Routing guide · lighting rules &amp; compatibility</summary>
        <div className="routing-guide-body">
          <p>
            Lighting rule: Maximum between Glow Automation and Multi on the same glow destination. A zero timeline cannot erase Multi. Without a Multi contribution, the original Glow Automation is preserved. Global legacy layer gains multiply individual layer gains; mappings on the exact same destination use Combine in list order. The linked legacy response is applied once.
          </p>
          <p>
            Min 1 keeps the original amount; Max controls the peak. Use Min 0 for gated lighting. Continuous sources return to neutral on pause; timed events hold at the playhead. Test Effect temporarily overrides the selected destination (including competing automations) for 8 seconds, without changing the saved project.
          </p>
        </div>
      </details>

      {!rows.length && (
        <div className="multi-empty">
          <b>No mappings yet</b>
          <span>Select an object and click Add mapping to route audio signals.</span>
        </div>
      )}

      {rows.map((b, i) => {
        const d = multiRuntime.diagnostics.get(b.id)
        const key = targetKey(b.target, b.shapeId, b.layerId)
        const destination = destinationInfo(b, options)
        const choices = b.legacy ? options.filter((o) => o.target.startsWith('composition.')) : options
        const testing = (routingRuntime.tests.get(b.id) ?? 0) > performance.now()
        const connected = !!d?.connected
        const status = !b.enabled && !testing
          ? 'Disabled'
          : !destination.available
            ? destination.status
            : testing
              ? 'Test Effect · temporary'
              : !props.library.snapshot.slots.audio
                ? 'No active audio signal'
                : !activeAudio
                  ? ['beat', 'drop', 'custom', 'grid'].includes(b.source)
                    ? 'Paused · event at playhead'
                    : 'No active audio signal · paused'
                  : !connected
                    ? 'No matching analysis / signal'
                    : !d?.raw
                      ? 'No active audio signal · baseline output'
                      : destination.status

        const hasConflict =
          (b.target === 'composition.glow' && glowTargetsObject(props.settings.glowAutomation, 'composition')) ||
          (b.target === 'media.glow' && glowTargetsObject(props.settings.glowAutomation, 'media', b.shapeId)) ||
          (b.target === 'particles.glow' &&
            (glowTargetsObject(props.settings.glowAutomation, 'particles', b.layerId) ||
              (!b.layerId &&
                props.settings.glowAutomation.scope === 'layer' &&
                props.settings.scene.layers.some(
                  (l) => l.id === props.settings.glowAutomation.layerId && l.type === 'particles',
                ))))

        return (
          <details className="multi-binding" data-binding-id={b.id} key={b.id} open={i === 0}>
            <summary className="multi-binding-summary">
              <span className="multi-binding-title">
                <strong>#{i + 1}</strong>
                <span>{labels[b.source]} → {destination.label}</span>
              </span>
              <span className={`multi-status-pill ${connected && activeAudio ? 'is-live' : ''}`}>{status}</span>
            </summary>

            <div className="multi-binding-body">
              <div className="multi-actions">
                <label className="routing-check">
                  <input
                    aria-label="Mapping enabled"
                    type="checkbox"
                    checked={b.enabled}
                    onChange={(e) => change(b.id, { enabled: e.target.checked })}
                  />
                  <span>Enabled</span>
                </label>
                <button type="button" onClick={() => add(b)} disabled={rows.length >= MAX_BINDINGS}>
                  Duplicate
                </button>
                <button className="multi-danger-btn" type="button" onClick={() => remove(b)}>
                  Delete
                </button>
              </div>

              {b.legacy && (
                <p className="routing-note">
                  Linked to Advanced → Audio Reactivity. Applied once; duplicate for an independent mapping.
                </p>
              )}

              <div className="multi-field-grid">
                <label className="multi-field">
                  <span>Source</span>
                  <select
                    aria-label="Mapping source"
                    value={b.source}
                    onChange={(e) => change(b.id, { source: e.target.value as Source })}
                  >
                    {Object.entries(labels)
                      .filter(([s]) => !b.legacy || !['rms', 'custom', 'grid'].includes(s))
                      .map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                  </select>
                </label>

                <label className="multi-field">
                  <span>Target / property</span>
                  <select
                    aria-label="Mapping target"
                    value={key}
                    onChange={(e) => {
                      const o = options.find((x) => targetKey(x.target, x.shapeId, x.layerId) === e.target.value)!
                      change(b.id, { target: o.target, shapeId: o.shapeId, layerId: o.layerId })
                      if (o.layerId || o.shapeId) selectObject((o.layerId ? 'layer:' : 'media:') + (o.layerId || o.shapeId))
                    }}
                  >
                    {!choices.some((o) => targetKey(o.target, o.shapeId, o.layerId) === key) && (
                      <option value={key} disabled>
                        Object missing · preserved ID {b.layerId || b.shapeId}
                      </option>
                    )}
                    {choices.map((o) => (
                      <option
                        value={targetKey(o.target, o.shapeId, o.layerId)}
                        key={targetKey(o.target, o.shapeId, o.layerId)}
                      >
                        {o.label}
                        {!o.available ? ' · ' + o.status : ''}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <p className="routing-wire">
                <span>{labels[b.source]}</span>
                <b>→</b>
                <strong>{destination.label}</strong>
                <span>{b.target.split('.').at(-1)}</span>
                <code>{b.layerId || b.shapeId || 'global'}</code>
              </p>

              {props.settings.glowAutomation.enabled && hasConflict && (
                <p className="routing-conflict">
                  Shared glow: Maximum (Glow Automation, Multi). A single halo is rendered.
                </p>
              )}
              {b.source === 'grid' && c.bpm <= 0 && (
                <p className="routing-note">Set BPM in Markers to drive the grid.</p>
              )}
              {b.source === 'drop' && !c.markers.some((m) => m.kind === 'drop' && m.confirmed) && (
                <p className="routing-note">No confirmed drops. Confirm suggestions in Markers.</p>
              )}
              {b.source === 'custom' && !c.markers.some((m) => m.kind === 'custom') && (
                <p className="routing-note">No custom markers. Add them in Markers.</p>
              )}

              <div className="multi-fields">
                {number(b, 'min', 'Min')}
                {number(b, 'max', 'Max')}
                {number(b, 'sensitivity', 'Sensitivity')}
              </div>

              <details className="multi-advanced">
                <summary>Advanced mapping parameters</summary>
                <div className="multi-fields">
                  {number(b, 'threshold', 'Threshold', 1)}
                  {number(b, 'attack', 'Attack (s)')}
                  {number(b, 'release', 'Release (s)')}
                </div>
                <div className="multi-field-grid">
                  <label className="routing-check">
                    <input
                      aria-label="Mapping invert"
                      type="checkbox"
                      checked={b.invert}
                      onChange={(e) => change(b.id, { invert: e.target.checked })}
                    />
                    <span>Invert</span>
                  </label>
                  <label className="multi-field">
                    <span>Combine</span>
                    <select
                      aria-label="Mapping combine"
                      value={b.combine}
                      onChange={(e) => change(b.id, { combine: e.target.value as Binding['combine'] })}
                    >
                      <option value="max">Maximum</option>
                      <option value="add">Additive (clamped)</option>
                      <option value="multiply">Multiply</option>
                    </select>
                  </label>
                </div>
              </details>

              <div className="multi-diagnostics">
                <div className="multi-diag-row">
                  <span>Input level</span>
                  <meter min={0} max={1} value={d?.raw ?? 0} />
                  <output data-multi-input>{(d?.raw ?? 0).toFixed(3)}</output>
                </div>
                <div className="multi-diag-row">
                  <span>Processed</span>
                  <span className="multi-diag-spacer" />
                  <output data-multi-processed>{(d?.smoothed ?? 0).toFixed(3)}</output>
                </div>
                <div className="multi-diag-row">
                  <span>Output mult.</span>
                  <meter min={0} max={10} value={d?.output ?? 1} />
                  <output data-multi-output>{(d?.output ?? 1).toFixed(3)}</output>
                </div>
                <span className="multi-diag-status" data-multi-connected>{status}</span>
              </div>

              <div className="multi-actions">
                <button
                  type="button"
                  disabled={!destination.available}
                  onClick={() => {
                    audioDiagnostics.test = null
                    glowIsolationTest.target = null
                    routingRuntime.tests.clear()
                    routingRuntime.tests.set(b.id, performance.now() + 8000)
                    highlightTarget(b.layerId || b.shapeId)
                    if (location.pathname === '/audio') showRoutingEditor(props.library.snapshot.route)
                  }}
                >
                  Test Effect
                </button>
                <button type="button" onClick={() => routingRuntime.tests.delete(b.id)}>
                  End test
                </button>
                <button
                  type="button"
                  disabled={!destination.available || !(b.layerId || b.shapeId)}
                  onClick={() => {
                    selectObject((b.layerId ? 'layer:' : 'media:') + (b.layerId || b.shapeId))
                    highlightTarget(b.layerId || b.shapeId)
                    if (location.pathname === '/audio') showRoutingEditor(props.library.snapshot.route)
                  }}
                >
                  Highlight Target
                </button>
              </div>
            </div>
          </details>
        )
      })}

      <div className="multi-footer">
        <p>
          Object transforms/intensity: Available in 2D. Media Shapes and composition: Available in 2D / 3D. Concert: Available in Concept Art / Elements. 3D object routing is not supported; existing Glow Automation Bloom remains available. No second scene is rendered in Audio. Open the editor to inspect the real destination.
        </p>
        <button
          className="multi-secondary-btn"
          type="button"
          onClick={() => showRoutingEditor(props.library.snapshot.route)}
        >
          View scene / Audio Routing
        </button>
        <p className="multi-export-note">
          PNG includes supported 2D/Media multipliers; composition filters, Concert Stage and Bloom remain outside PNG export. Export Studio records supported 2D scenes as WebM; its coverage check blocks unsupported compositions.
        </p>
      </div>
    </section>
  )
}
