import { useId, useRef } from 'react'

import type { ReactNode } from 'react'

type ConfirmButtonProperties = {
  /** What the action does, and whether it can be undone. */
  readonly children: ReactNode;
  readonly confirmLabel: string;
  readonly isPending: boolean;
  readonly label: string;
  readonly onConfirm: () => void;
  readonly title: string;
}

/** A button whose action is confirmed in a dialog first. */
const ConfirmButton = ({ children, confirmLabel, isPending, label, onConfirm, title }: ConfirmButtonProperties) => {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  const closeDialog = () => {
    dialogRef.current?.close()
  }

  return (
    <>
      <button
        className="button danger"
        disabled={isPending}
        onClick={
          () => {
            dialogRef.current?.showModal()
          }
        }
        type="button"
      >
        {label}
      </button>
      <dialog aria-labelledby={titleId} ref={dialogRef}>
        <h2 id={titleId}>
          {title}
        </h2>
        <p>
          {children}
        </p>
        <div className="actions">
          <button className="button" onClick={closeDialog} type="button">
            {'Annuler'}
          </button>
          <button
            className="button danger-filled"
            onClick={
              () => {
                closeDialog()
                onConfirm()
              }
            }
            type="button"
          >
            {confirmLabel}
          </button>
        </div>
      </dialog>
    </>
  )
}

export { ConfirmButton }
