import { ReactNode } from 'react';

export interface Column<Row> {
  header: string;
  cell(row: Row): ReactNode;
  /** `number` lines the digits up on the right; `short` keeps a date or an amount on one line; `words` never breaks inside a word. */
  kind?: 'number' | 'short' | 'words' | 'actions';
}

interface Props<Row> {
  /** Says what the table lists, for screen readers. */
  caption: string;
  columns: Column<Row>[];
  rows: Row[];
  rowKey(row: Row): string;
}

/**
 * A table that turns into cards on a phone. The roles are written out because browsers drop them
 * when CSS changes how a table is displayed.
 */
export function Table<Row>({ caption, columns, rows, rowKey }: Props<Row>) {
  return (
    <table className="table" role="table">
      <caption className="for-screen-readers">{caption}</caption>
      <thead role="rowgroup">
        <tr role="row">
          {columns.map(({ header, kind = 'text' }) => (
            <th key={header} scope="col" role="columnheader" className={`cell-${kind}`}>
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row) => (
          <tr key={rowKey(row)} role="row">
            {columns.map(({ header, cell, kind = 'text' }) => (
              <td key={header} role="cell" data-label={header} className={`cell-${kind}`}>
                {cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
