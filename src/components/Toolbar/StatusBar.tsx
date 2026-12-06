import type { DocState, DocumentStats, WorkspaceMode } from '../../lib/types';
import type { PageSetting } from '../../lib/page';
import { useSyncExternalStore } from 'react';
import { formatCaret } from '../../lib/caret';
import { getCaret, subscribeToCaret } from '../../lib/caretStore';
import { canZoomIn, canZoomOut, formatZoom } from '../../lib/zoom';
import { isDirty } from '../../state/documents';
import { PageControls } from './PageControls';

interface StatusBarProps {
  doc: DocState | null;
  stats: DocumentStats | null;
  mode: WorkspaceMode;
  rendering: boolean;
  zoom: number;
  /** False with no document open, and in Edit mode where there is no preview. */
  zoomEnabled: boolean;
  page: PageSetting;
  onPageChange: (page: PageSetting) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
}

export function StatusBar({
  doc,
  stats,
  mode,
  rendering,
  zoom,
  zoomEnabled,
  page,
  onPageChange,
  onZoomIn,
  onZoomOut,
  onZoomReset,
}: StatusBarProps) {
  // `status` is the file's relationship to disk (README §External changes); the
  // dirty flag is the buffer's relationship to `savedSource`. They answer
  // different questions, so a missing file must not be reported as "Saved".
  const statusLabel = !doc
    ? 'No document'
    : doc.status === 'missing'
      ? 'File missing'
      : doc.status === 'error'
        ? 'Unavailable'
        : isDirty(doc)
          ? 'Modified'
          : 'Saved';

  const caret = useSyncExternalStore(subscribeToCaret, getCaret);
  const caretText = caret ? formatCaret(caret) : null;

  // Deliberately not a live region: it now holds interactive controls, and the
  // statistics change on every keystroke, so announcing the whole bar would be
  // noise. Transient messages use the `.notice` banner, which is announced.
  return (
    <div className="statusbar">
      <span className="statusbar-item" title={doc?.error}>
        {statusLabel}
      </span>

      {doc?.origin?.kind === 'file' ? (
        <span className="statusbar-item statusbar-path" title={doc.origin.path}>
          {doc.origin.path}
        </span>
      ) : null}

      {doc?.origin?.kind === 'remote' ? (
        <span className="statusbar-item statusbar-path" title={doc.origin.finalUrl}>
          {doc.origin.finalUrl}
        </span>
      ) : null}

      <span className="statusbar-item">
        {doc ? `${doc.encoding.eol === '\r\n' ? 'CRLF' : 'LF'}${doc.encoding.bom ? ' · BOM' : ''}` : ''}
      </span>

      {caretText ? (
        <span className="statusbar-item statusbar-caret" title={caretText.title}>
          {caretText.text}
        </span>
      ) : null}

      <span className="statusbar-spacer" />

      {rendering ? <span className="statusbar-item">Rendering…</span> : null}
      {stats ? (
        <>
          <span className="statusbar-item">{stats.words} words</span>
          <span className="statusbar-item">{stats.characters} characters</span>
          <span className="statusbar-item">{stats.readingMinutes} min read</span>
        </>
      ) : null}
      <span className="statusbar-item statusbar-mode">{mode} mode</span>

      {/* Paper and margin sit beside the zoom stepper: same surface, same reason.
          They describe the reading page, like the zoom does. */}
      <PageControls page={page} onChange={onPageChange} disabled={!zoomEnabled} />

      {/* Zoom lives here, not in the toolbar: the toolbar row has no room left at
          the default window width, and this is where Word and PDF readers put it. */}
      <div className="zoom-group" role="group" aria-label="Zoom">
        <button
          type="button"
          className="button ghost small"
          onClick={onZoomOut}
          disabled={!zoomEnabled || !canZoomOut(zoom)}
          aria-label="Zoom out"
          title="Zoom out (Ctrl+-)"
        >
          −
        </button>
        <button
          type="button"
          className="button ghost small zoom-value"
          onClick={onZoomReset}
          disabled={!zoomEnabled}
          aria-label={`Zoom ${formatZoom(zoom)}; reset to 100%`}
          title="Reset zoom to 100% (Ctrl+0)"
        >
          {formatZoom(zoom)}
        </button>
        <button
          type="button"
          className="button ghost small"
          onClick={onZoomIn}
          disabled={!zoomEnabled || !canZoomIn(zoom)}
          aria-label="Zoom in"
          title="Zoom in (Ctrl++)"
        >
          +
        </button>
      </div>
    </div>
  );
}
