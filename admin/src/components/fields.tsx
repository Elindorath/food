import { useId } from 'react'

import type { InputHTMLAttributes } from 'react'

type InputMode = NonNullable<InputHTMLAttributes<HTMLInputElement>['inputMode']>

type Option = { label: string; value: string; }

type SelectFieldProperties = {
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly options: readonly Option[];
  readonly value: string;
}

type TextFieldProperties = {
  readonly label: string;
  readonly onChange: (value: string) => void;
  readonly value: string;
  readonly error?: string;
  readonly inputMode?: InputMode;
  readonly placeholder?: string;
}

const SelectField = ({ label, onChange, options, value }: SelectFieldProperties) => {
  const id = useId()

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
      </label>
      <select
        id={id}
        onChange={
          ({ target }) => {
            onChange(target.value)
          }
        }
        value={value}
      >
        {
          options.map((option) => {
            return (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            )
          })
        }
      </select>
    </div>
  )
}

const TextField = ({ error = '', inputMode = 'text', label, onChange, placeholder, value }: TextFieldProperties) => {
  const id = useId()
  const errorId = `${id}-error`

  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
      </label>
      <input
        aria-describedby={error === '' ? undefined : errorId}
        aria-invalid={error !== ''}
        autoComplete="off"
        id={id}
        inputMode={inputMode}
        onChange={
          ({ target }) => {
            onChange(target.value)
          }
        }
        placeholder={placeholder}
        type={inputMode === 'search' ? 'search' : 'text'}
        value={value}
      />
      {
        error !== '' && (
          <p className="field-error" id={errorId}>
            {error}
          </p>
        )
      }
    </div>
  )
}

export { SelectField, TextField }
export type { Option }
