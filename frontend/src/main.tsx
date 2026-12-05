import React, { useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { GlobalTooltip } from './components/GlobalTooltip';
import { Button } from './components/ui';
import { Notice } from './components/component-patterns';
import { HostedRecordsError, loadHostedRecords, previewHostedBatchImport, saveHostedRecord, type HostedRecords, type PreviewBatchImport, type SendRecordCommand } from './lib/hosted-records';
import './index.css';
import './components/global-tooltip.css';
function HostedWorkspace() {
 const [records, setRecords] = useState<HostedRecords>();
 const [error, setError] = useState('');
 const [attempt, setAttempt] = useState(0);
 const [refreshNotice, setRefreshNotice] = useState('');
 const busy = useRef(false);
 const pending = useRef(new Map<string, string>());
 useEffect(() => {
  const controller = new AbortController();
  loadHostedRecords(controller.signal).then(data => {
   if (!controller.signal.aborted) { setRecords(data); setRefreshNotice(''); }
  }).catch((failure: unknown) => {
   if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Could not load hosted records.');
  });
  return () => controller.abort();
 }, [attempt]);
 const refreshOnConflict = async (error: unknown) => {
  if (!(error instanceof HostedRecordsError) || error.code !== 'stale_edit' && !(error.status === 409 && !error.code)) return;
  try { setRecords(await loadHostedRecords(AbortSignal.timeout(20_000))); }
  catch { setRefreshNotice('Refresh Records before saving again.'); }
 };
 const send: SendRecordCommand = async command => {
  if (!records?.writable || refreshNotice || busy.current) throw new Error('Records are updating. Try again when the update is complete.');
  busy.current = true;
  const signature = JSON.stringify(command);
  const key = pending.current.get(signature) || crypto.randomUUID();
  pending.current.set(signature, key);
  try {
   const result = await saveHostedRecord(command, records.revision, key);
   pending.current.delete(signature);
   try { setRecords(await loadHostedRecords(AbortSignal.timeout(20_000))); }
   catch { setRefreshNotice('Saved. Refresh Records to see the latest changes.'); }
   return result;
  } catch (error) {
   if (error instanceof HostedRecordsError && error.status < 500) {
    pending.current.delete(signature);
    await refreshOnConflict(error);
   }
   throw error;
  } finally { busy.current = false; }
 };
 const previewImport: PreviewBatchImport = async input => {
  if (!records?.writable || refreshNotice || busy.current) throw new Error('Records are updating. Try again when the update is complete.');
  busy.current = true;
  try {
   const report = await previewHostedBatchImport(input, records.revision);
   setRecords({ ...records, revision:report.revision });
   return report;
  } catch (error) {
   await refreshOnConflict(error);
   throw error;
  } finally { busy.current = false; }
 };
 if (records) return <>
  {refreshNotice && <Notice tone="warning" title={refreshNotice}><Button onClick={() => setAttempt(value => value + 1)}>Refresh</Button></Notice>}
  <App hosted={records} sendRecordCommand={records.writable && !refreshNotice ? send : undefined}
   previewBatchImport={records.writable && !refreshNotice ? previewImport : undefined} />
 </>;
 return <main className="page-scroll">
  <Notice tone={error ? 'warning' : 'info'} title={error ? 'Records could not load' : 'Loading Records'}>{error}</Notice>
  {error && <div><Button onClick={() => { setError(''); setAttempt(value => value + 1); }}>Retry</Button> <a href="/login">Sign in</a></div>}
 </main>;
}

const hosted = window.location.pathname === '/workspace-v0196';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode>{hosted ? <HostedWorkspace /> : <App />}<GlobalTooltip /></React.StrictMode>);
