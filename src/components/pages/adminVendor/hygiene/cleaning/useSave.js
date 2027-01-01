import { fieldErrors, formError, useAction } from "../settings/common";

/**
 * Saves something that answers with the new overview. Returns [save, busy, fields, message, reset]:
 * save(fn) is true when it worked; `message` leaves out the fields named in `shown`.
 */
export default function useSave(setOverview, shown = []) {
  const [run, busy, error, setError] = useAction();
  const save = (fn) =>
    run(async () => {
      setOverview(await fn());
      return true;
    }).catch(() => false);
  return [save, busy, error ? fieldErrors(error) : {}, formError(error, shown), () => setError(null)];
}
