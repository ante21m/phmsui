'use client';
import { useMemo, useState, useCallback } from 'react';
import { MdSearch, MdPictureAsPdf, MdPrint } from 'react-icons/md';
import { SmartTable, type SmartColumn } from '@/components';
import { useGetSoldDrugCountsReportQuery, SoldDrugCount } from '@/store/services/drugApi';
import { exportPdf, formatMoney, printTable } from '../reportUtils';
import ReportError from '../ReportError';
import styles from '../Reports.module.css';

export default function SoldDrugCountsReport() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [params, setParams] = useState<Record<string, any>>({ limit: 10000 });
  const { data, isLoading, isError, refetch } = useGetSoldDrugCountsReportQuery(params);

  const applyFilter = useCallback(() => {
    setParams({ limit: 10000, startDate: startDate || undefined, endDate: endDate || undefined });
  }, [startDate, endDate]);

  const columns = useMemo<SmartColumn<SoldDrugCount>[]>(
    () => [
      { accessor: 'drugName', header: 'Drug Name', sortable: true, render: (row) => `${row.drugName} ${row.dosageForm || ''} ${row.strength || ''}`.trim() },
      { accessor: 'unitPrice', header: 'Unit Price', sortable: true, textAlign: 'right', render: (row) => formatMoney(row.unitPrice) },
      { accessor: 'totalSold', header: 'Total Sold', sortable: true, textAlign: 'right', render: (row) => row.totalSold.toLocaleString('en-US') },
      { accessor: 'totalPaid', header: 'Total Paid', sortable: true, textAlign: 'right', render: (row) => formatMoney(row.totalPaid) },
    ],
    []
  );

  const handlePdf = () => {
    const items = data?.data ?? [];
    exportPdf(
      'Sold Drug Counts',
      ['Drug Name', 'Unit Price', 'Total Sold', 'Total Paid'],
      items.map((r) => [`${r.drugName} ${r.dosageForm || ''} ${r.strength || ''}`.trim(), formatMoney(r.unitPrice), r.totalSold.toLocaleString('en-US'), formatMoney(r.totalPaid)]),
      'sold-drug-counts'
    );
  };

  return (
    <div className={styles.page}>
      <div className={styles.headerBar}>
        <h2 className={styles.headerTitle}>Sold Drug Counts</h2>
      </div>
      <div className={styles.filters}>
        <span className={styles.filterLabel}>Date Filter:</span>
        <input type="date" className={styles.dateInput} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <span>to</span>
        <input type="date" className={styles.dateInput} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        <div className={styles.actionGroup}>
          <button className={styles.filterBtn} onClick={applyFilter} title="Search"><MdSearch /></button>
          <button className={`${styles.actionBtnInline} ${styles.actionBtnPdf}`} onClick={handlePdf} title="Export PDF"><MdPictureAsPdf /></button>
          <button className={styles.actionBtnInline} onClick={() => printTable('Sold Drug Counts', ['Drug Name', 'Unit Price', 'Total Sold', 'Total Paid'], (data?.data ?? []).map(r => [`${r.drugName} ${r.dosageForm || ''} ${r.strength || ''}`.trim(), formatMoney(r.unitPrice), r.totalSold.toLocaleString('en-US'), formatMoney(r.totalPaid)]))} title="Print"><MdPrint /></button>
        </div>
      </div>
      {isError && <ReportError onRetry={refetch} />}
      <SmartTable
        title=""
        data={data?.data ?? []}
        columns={columns}
        isLoading={isLoading}
        rowKey={(row) => `${row.drugName}-${row.dosageForm ?? ''}-${row.strength ?? ''}`}
        withSearch withPagination withRowNumbers
        defaultPageSize={20}
        emptyMessage="No sold drug data found."
        classNames={{ pageHeader: styles.customPageHeader, headerAction: styles.customHeaderAction }}
      />
      {data?.data?.length ? (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <div style={{ background: '#1a73e8', color: '#fff', padding: '10px 28px', borderRadius: 8, fontWeight: 700, fontSize: 17, letterSpacing: 0.5 }}>
            Grand Total: {formatMoney(data.data.reduce((s, r) => s + r.totalPaid, 0))} Birr
          </div>
        </div>
      ) : null}
    </div>
  );
}