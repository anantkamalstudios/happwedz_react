import { createContext, useContext, useEffect, useRef } from "react";

/**
 * How a Storefront tab hands its save to the shared save bar (issue 20).
 *
 * A tab calls useStorefrontSave({ save }) instead of drawing its own Save button.
 *  - save:     the tab's existing save handler. Return true/false if the tab saves
 *              through its own API; tabs that call onSave (the Storefront listing
 *              save) can return nothing and the bar reads the outcome from there.
 *  - dirty:    extra unsaved state the Storefront can't see (picked files, FAQ answers).
 *  - canSave:  overrides "enabled only when something changed" (e.g. a verification
 *              submission that is due even with nothing edited).
 *  - label:    button text when "Save changes" is the wrong word.
 *  - ownToast: the tab already tells the vendor it saved; the bar stays quiet.
 * Outside the Storefront (no provider) the hook does nothing.
 */
const StorefrontSaveContext = createContext(null);

export const StorefrontSaveProvider = StorefrontSaveContext.Provider;

export function useStorefrontSave(options) {
  const ctx = useContext(StorefrontSaveContext);
  const ref = useRef(options);
  ref.current = options;

  useEffect(() => (ctx ? ctx.register(ref) : undefined), [ctx]);

  const { dirty, canSave, label } = options;
  useEffect(() => {
    ctx?.changed();
  }, [ctx, dirty, canSave, label]);

  return Boolean(ctx);
}
