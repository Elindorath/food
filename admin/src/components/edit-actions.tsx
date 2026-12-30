import { messageOf } from '@/utils/message-of'

import { Notice } from './notice'

type EditActionsProperties = {
  readonly error: Error | null;

  /** Nothing to save, or a field to correct first. */
  readonly isDisabled: boolean;
  readonly isPending: boolean;
  readonly isSaved: boolean;

  /** Reads the document again, and drops what was typed. */
  readonly onReload: () => void;
}

/** The end of an edit form: its button, and what became of the last save. */
const EditActions = ({ error, isDisabled, isPending, isSaved, onReload }: EditActionsProperties) => {
  return (
    <>
      {
        error !== null && (
          <Notice tone="error">
            {messageOf(error)}
            {' '}
            <button className="link" onClick={onReload} type="button">
              {'Recharger la fiche'}
            </button>
          </Notice>
        )
      }
      {
        (isSaved && isDisabled) && (
          <Notice tone="success">
            {'Enregistré.'}
          </Notice>
        )
      }
      <div className="actions">
        <button className="button primary" disabled={isDisabled || isPending} type="submit">
          {isPending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </>
  )
}

export { EditActions }
