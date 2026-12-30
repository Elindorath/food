import type { ReactNode } from 'react'

type NoticeProperties = {
  readonly children: ReactNode;
  readonly tone: 'error' | 'success';
}

const Notice = ({ children, tone }: NoticeProperties) => {
  return tone === 'error'
    ? (
        <p className="notice error" role="alert">
          {children}
        </p>
      )
    : (
        <output className="notice">
          {children}
        </output>
      )
}

export { Notice }
