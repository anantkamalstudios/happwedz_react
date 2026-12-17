import React, { useState } from "react";

const STORAGE_KEY = "vd:assistantHidden";

const readHidden = () => {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

/**
 * The floating AI assistant on the vendor dashboard (issue 28). The vendor can
 * hide it, and the choice is remembered; a small tab at the screen edge brings
 * it back. The launcher and its chat panel are fixed to the screen, so the box
 * itself takes no space and covers nothing.
 */
export default function DashboardAssistant({ children }) {
  const [hidden, setHidden] = useState(readHidden);

  const update = (value) => {
    setHidden(value);
    try {
      if (value) localStorage.setItem(STORAGE_KEY, "1");
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Private mode: the choice lasts for this visit only.
    }
  };

  return (
    <div className="vd-assistant" style={{ position: "fixed", right: 0, bottom: 0, width: 0, height: 0, zIndex: 999 }}>
      {hidden ? (
        <button type="button" className="vd-assistant-show" onClick={() => update(false)}>
          <span aria-hidden="true">✦</span> AI assistant
        </button>
      ) : (
        <>
          {children}
          <button
            type="button"
            className="vd-assistant-hide"
            onClick={() => update(true)}
            aria-label="Hide the AI assistant"
            title="Hide the AI assistant"
          >
            <span aria-hidden="true">×</span>
          </button>
        </>
      )}
    </div>
  );
}
