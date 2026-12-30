import { messageOf } from '@/utils/message-of'

import { Loading } from './loading'
import { Notice } from './notice'

import type { UseInfiniteQueryResult } from '@tanstack/react-query'
import type { ReactElement } from 'react'

type PagedTableProperties<Item> = {
  readonly columns: readonly string[];
  readonly emptyText: string;
  readonly query: UseInfiniteQueryResult<Item[]>;
  readonly renderRow: (item: Item) => ReactElement;
}

/** The rows read so far of a collection, and the button that reads the next page. */
const PagedTable = <Item,>({ columns, emptyText, query, renderRow }: PagedTableProperties<Item>) => {
  const { data: items, error, fetchNextPage, hasNextPage, isFetchingNextPage } = query

  if (error !== null) {
    return (
      <Notice tone="error">
        {messageOf(error)}
      </Notice>
    )
  }

  if (items === undefined) {
    return <Loading />
  }

  if (items.length === 0) {
    return (
      <p className="hint">
        {emptyText}
      </p>
    )
  }

  return (
    <>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {
                columns.map((column) => {
                  return (
                    <th key={column} scope="col">
                      {column}
                    </th>
                  )
                })
              }
            </tr>
          </thead>
          <tbody>
            {
              items.map((item) => {
                return renderRow(item)
              })
            }
          </tbody>
        </table>
      </div>
      {
        hasNextPage && (
          <button
            className="button"
            disabled={isFetchingNextPage}
            onClick={
              () => {
                void fetchNextPage()
              }
            }
            type="button"
          >
            {'Afficher la suite'}
          </button>
        )
      }
    </>
  )
}

export { PagedTable }
