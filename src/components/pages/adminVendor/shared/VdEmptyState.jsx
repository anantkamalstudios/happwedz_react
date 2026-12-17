import React from "react";
import { Link } from "react-router-dom";

/**
 * The dashboard's one empty state: an icon, a title, one helpful line and a
 * primary action, so an empty page always says what to do next instead of
 * "Check back later!".
 *
 * @param {object}  props
 * @param {React.ReactNode} props.icon     a react-icon element
 * @param {string}  props.title
 * @param {React.ReactNode} [props.text]   one line on why it is empty / how it fills up
 * @param {{label: string, to?: string, onClick?: Function, icon?: React.ReactNode}} [props.action]
 *        the primary button: a route (`to`) or a handler (`onClick`)
 * @param {boolean} [props.compact]        for narrow columns (a list beside a detail panel)
 */
export default function VdEmptyState({ icon, title, text, action, compact = false }) {
  let button = null;
  if (action) {
    const body = (
      <>
        {action.icon}
        {action.label}
      </>
    );
    button = action.to ? (
      <Link to={action.to} className="vd-btn vd-btn-primary vd-empty-action">
        {body}
      </Link>
    ) : (
      <button type="button" className="vd-btn vd-btn-primary vd-empty-action" onClick={action.onClick}>
        {body}
      </button>
    );
  }

  return (
    <div className={`vd-empty${compact ? " vd-empty--compact" : ""}`} role="status">
      {icon && (
        <span className="vd-empty-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <p className="vd-empty-title">{title}</p>
      {text && <p className="vd-empty-text">{text}</p>}
      {button}
    </div>
  );
}
