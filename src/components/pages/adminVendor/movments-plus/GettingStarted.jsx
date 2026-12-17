import React from "react";
import { FiCheck } from "react-icons/fi";
import { setupSteps } from "./momentsFormat";

/**
 * Three-step set-up guide on the Moments+ overview, shown until every step is
 * done. Steps 1 and 2 carry the main (pink) buttons; sharing is secondary.
 */
const GettingStarted = ({ counts, onNavigate }) => {
  const { steps, doneCount, complete } = setupSteps(counts);
  if (complete) return null;
  // The first unfinished step is the one to do now; later ones wait for it.
  const current = steps.findIndex((s) => !s.done);

  return (
    <section className="mp-guide" aria-labelledby="mp-guide-title">
      <div className="mp-guide-head">
        <h3 id="mp-guide-title" className="mp-card-title">
          Get your first gallery live
        </h3>
        <span className="mp-guide-count">
          {doneCount} of {steps.length} done
        </span>
      </div>
      <ol className="mp-guide-steps">
        {steps.map((step, i) => {
          const state = step.done ? "done" : i === current ? "current" : "todo";
          return (
            <li key={step.key} className={`mp-guide-step is-${state}`}>
              <span className="mp-guide-num" aria-hidden="true">
                {step.done ? <FiCheck size={16} /> : i + 1}
              </span>
              <div className="mp-guide-body">
                <p className="mp-guide-title">
                  {step.title}
                  {step.done && <span className="visually-hidden"> (done)</span>}
                </p>
                <p className="mp-guide-text">{step.text}</p>
                {!step.done && onNavigate && (
                  <button
                    type="button"
                    className={`vd-btn ${step.primary ? "vd-btn-primary" : "vd-btn-outline"}`}
                    onClick={() => onNavigate(step.action.to)}
                    disabled={i > current}
                    title={i > current ? `Do step ${current + 1} first` : undefined}
                  >
                    {step.action.label}
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default GettingStarted;
