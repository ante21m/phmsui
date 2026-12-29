import type { ReactNode } from 'react';
import styles from './DetailsTable.module.css';

export interface DetailsTableRow {
  label: string;
  value: ReactNode;
}

export default function DetailsTable({ rows }: { rows: DetailsTableRow[] }) {
  return (
    <div className={styles.detailsTable} role="table">
      {rows.map(({ label, value }) => (
        <div className={styles.detailsRow} role="row" key={label}>
          <div className={styles.detailLabel} role="rowheader">{label}</div>
          <div className={styles.detailValue} role="cell">{value ?? '—'}</div>
        </div>
      ))}
    </div>
  );
}
