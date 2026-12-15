import React from "react";

/**
 * The one save bar for long dashboard forms (issue 20): sticks to the bottom of the
 * form, says whether there is anything to save, and offers Save and Discard.
 * Save is disabled until something changes; both are disabled while saving.
 */
export default function SaveBar({
  dirty,
  canSave = dirty,
  saving = false,
  onSave,
  onDiscard,
  saveLabel = "Save changes",
}) {
  const status = saving ? "Saving…" : dirty ? "You have unsaved changes" : "No unsaved changes";
  return (
    <div className={`vd-savebar${dirty ? " is-dirty" : ""}`} role="region" aria-label="Save changes">
      <span className="vd-savebar-status" aria-live="polite">
        {dirty && !saving && <span className="vd-savebar-dot" aria-hidden="true" />}
        {status}
      </span>
      <div className="vd-savebar-actions">
        <button
          type="button"
          className="vd-btn vd-btn-outline"
          onClick={onDiscard}
          disabled={!dirty || saving}
        >
          Discard
        </button>
        <button
          type="button"
          className="vd-btn vd-btn-primary"
          onClick={onSave}
          disabled={!canSave || saving}
          aria-busy={saving || undefined}
        >
          {saving && <span className="spinner-border spinner-border-sm" aria-hidden="true" />}
          {saving ? "Saving…" : saveLabel}
        </button>
      </div>
    </div>
  );
}
