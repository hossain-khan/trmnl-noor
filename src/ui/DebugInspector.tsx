import type { LastMarkupCapture } from "../core/trmnl/types.js";

export interface SettingsDebugContext {
  lastMarkup: LastMarkupCapture | null;
  mergeVariablesPreview: Record<string, unknown>;
}

export function DebugInspector({ debug }: { debug: SettingsDebugContext }) {
  return (
    <details class="debug-inspector">
      <summary>TRMNL 3P Debug Inspector</summary>
      <p class="hint">
        Visible only when <code>SHOW_DEBUG_INSPECTOR=true</code>. Sensitive tokens are masked.
      </p>
      <h3>Last /markup Request</h3>
      {debug.lastMarkup ? (
        <pre>{JSON.stringify(debug.lastMarkup, null, 2)}</pre>
      ) : (
        <p class="hint">No /markup request recorded yet for this installation.</p>
      )}
      <h3>Merge Variables Preview</h3>
      <pre>{JSON.stringify(debug.mergeVariablesPreview, null, 2)}</pre>
    </details>
  );
}
