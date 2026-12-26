'use client';

import styles from './Reports.module.css';

export default function ReportError({ onRetry }: { onRetry: () => unknown }) {
  return (
    <div className={styles.reportError} role="alert">
      <span>Could not load this report. Check the API connection and try again.</span>
      <button type="button" onClick={() => { void onRetry(); }}>Retry</button>
    </div>
  );
}
