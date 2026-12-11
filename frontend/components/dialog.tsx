'use client';

import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';

type NoteRequest = {
  title: string;
  description?: string;
  label: string;
  placeholder?: string;
  confirmLabel: string;
  cancelLabel: string;
  danger?: boolean;
  required?: boolean;
};

type PendingNote = NoteRequest & { resolve: (value: string | null) => void };

/**
 * Promise-based replacement for window.prompt built on the native <dialog>
 * element, so focus trapping, Escape-to-close and the backdrop come for free.
 *
 *   const [dialog, askForNote] = useNoteDialog();
 *   const note = await askForNote({ ... }); // string, or null when cancelled
 *   return <>{dialog}...</>;
 */
export function useNoteDialog() {
  const [pending, setPending] = useState<PendingNote | null>(null);
  const [value, setValue] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (pending && dialog && !dialog.open) dialog.showModal();
  }, [pending]);

  const ask = useCallback((request: NoteRequest) => new Promise<string | null>((resolve) => {
    setValue('');
    setPending({ ...request, resolve });
  }), []);

  function finish(result: string | null) {
    pending?.resolve(result);
    setPending(null);
    dialogRef.current?.close();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = value.trim();
    if (pending?.required !== false && !trimmed) return;
    finish(trimmed);
  }

  const element = pending ? (
    <dialog
      ref={dialogRef}
      className="note-dialog"
      aria-labelledby="note-dialog-title"
      onCancel={(event) => { event.preventDefault(); finish(null); }}
      onClick={(event) => { if (event.target === event.currentTarget) finish(null); }}
    >
      <form onSubmit={submit}>
        <h2 id="note-dialog-title">{pending.title}</h2>
        {pending.description ? <p>{pending.description}</p> : null}
        <label>
          <span>{pending.label}</span>
          <textarea
            autoFocus
            rows={4}
            value={value}
            placeholder={pending.placeholder}
            required={pending.required !== false}
            onChange={(event) => setValue(event.target.value)}
          />
        </label>
        <div className="note-dialog-actions">
          <button className="button button-ghost" type="button" onClick={() => finish(null)}>{pending.cancelLabel}</button>
          <button className={pending.danger ? 'button button-danger' : 'button'} type="submit" disabled={pending.required !== false && !value.trim()}>{pending.confirmLabel}</button>
        </div>
      </form>
    </dialog>
  ) : null;

  return [element, ask] as const;
}
