import { useRef, useState } from 'react';

export function useRecordSubmission(notify: (message: string) => void) {
 const pending = useRef(false);
 const [saving, setSaving] = useState(false);
 const showError = (error: unknown) => notify(error instanceof Error ? error.message : 'Could not save the record.');

 function submit<T>(save: () => T | Promise<T>, afterSave: (value: T) => void) {
  if (pending.current) return;
  try {
   const result = save();
   if (!(result instanceof Promise)) { afterSave(result); return; }
   pending.current = true;
   setSaving(true);
   void result.then(afterSave).catch(showError).finally(() => {
    pending.current = false;
    setSaving(false);
   });
  } catch (error) { showError(error); }
 }
 return { saving, submit };
}
