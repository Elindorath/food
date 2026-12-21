import { useState } from 'react'

/** A sheet and its content, which stays while the sheet closes. */
export const useSheet = <Content>() => {
  const [content, setContent] = useState<Content>()
  const [visible, setVisible] = useState(false)

  return {
    content,
    update: setContent,
    visible,
    close: () => {
      setVisible(false)
    },
    open: (next: Content) => {
      setContent(next)
      setVisible(true)
    },
  }
}
