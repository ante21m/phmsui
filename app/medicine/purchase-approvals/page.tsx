'use client';
import { useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { MdCheckCircle, MdCancel, MdClose, MdVisibility } from 'react-icons/md';
import { SmartTable, type SmartColumn } from '@/components';
import {
  useGetPurchasesQuery,
  useGetItemPurchasesQuery,
  useApproveDrugPurchaseMutation,
  useRejectDrugPurchaseMutation,
  useApproveItemPurchaseMutation,
  useRejectItemPurchaseMutation,
  type DrugPurchase,
  type ItemPurchase,
  type PurchaseStatus,
} from '@/store/services/drugApi';
import styles from './PurchaseApprovals.module.css';

type PurchaseType = 'DRUG' | 'ITEM';
type StatusTab = 'pending' | 'completed';
type TypeFilter = 'ALL' | PurchaseType;

interface ApprovalItemView {
  id: string;
  name: string;
  batchNo?: string;
  expiryDate?: string;
  quantity: number;
  purchasePrice: number;
  salePrice: number;
}

interface ApprovalRow {
  id: string;
  type: PurchaseType;
  invoiceNo: string;
  purchaseDate: string;
  status: PurchaseStatus;
  itemCount: number;
  totalQty: number;
  totalCost: number;
  rejectionReason?: string | null;
  items: ApprovalItemView[];
}

const statusOf = (s?: string): PurchaseStatus => (s === 'PENDING' || s === 'REJECTED' ? s : 'APPROVED');
const formatDate = (d?: string) => (d ? new Date(d).toLocaleDateString() : '-');
const money = (n: number) => n.toFixed(2);

export default function PurchaseApprovalsPage() {
  const { data: drugRes, isLoading: drugsLoading, refetch: refetchDrugs } = useGetPurchasesQuery();
  const { data: itemRes, isLoading: itemsLoading, refetch: refetchItems } = useGetItemPurchasesQuery();
  const [approveDrug, { isLoading: approvingDrug }] = useApproveDrugPurchaseMutation();
  const [rejectDrug, { isLoading: rejectingDrug }] = useRejectDrugPurchaseMutation();
  const [approveItem, { isLoading: approvingItem }] = useApproveItemPurchaseMutation();
  const [rejectItem, { isLoading: rejectingItem }] = useRejectItemPurchaseMutation();

  const [tab, setTab] = useState<StatusTab>('pending');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('ALL');
  const [viewing, setViewing] = useState<ApprovalRow | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showReject, setShowReject] = useState(false);

  const rows = useMemo<ApprovalRow[]>(() => {
    const out: ApprovalRow[] = [];
    for (const p of (drugRes?.data ?? []) as DrugPurchase[]) {
      out.push({
        id: p.id,
        type: 'DRUG',
        invoiceNo: p.invoiceNo,
        purchaseDate: p.purchaseDate,
        status: statusOf(p.status),
        itemCount: p.items?.length ?? 0,
        totalQty: (p.items ?? []).reduce((s, it) => s + Number(it.quantity ?? 0), 0),
        totalCost: (p.items ?? []).reduce((s, it) => s + Number(it.purchasePrice ?? 0) * Number(it.quantity ?? 0), 0),
        rejectionReason: p.rejectionReason,
        items: (p.items ?? []).map(it => ({
          id: it.id,
          name: it.drug?.genericName ? `${it.drug.genericName} ${it.drug.dosageForm ?? ''} - ${it.drug.strength ?? ''}` : it.drugName,
          batchNo: it.batchNo,
          expiryDate: it.expiryDate,
          quantity: Number(it.quantity ?? 0),
          purchasePrice: Number(it.purchasePrice ?? 0),
          salePrice: Number(it.salePrice ?? 0),
        })),
      });
    }
    for (const p of (itemRes?.data ?? []) as ItemPurchase[]) {
      out.push({
        id: p.id,
        type: 'ITEM',
        invoiceNo: p.invoiceNo,
        purchaseDate: p.purchaseDate,
        status: statusOf(p.status),
        itemCount: p.items?.length ?? 0,
        totalQty: (p.items ?? []).reduce((s, it) => s + Number(it.quantity ?? 0), 0),
        totalCost: (p.items ?? []).reduce((s, it) => s + Number(it.purchasePrice ?? 0) * Number(it.quantity ?? 0), 0),
        rejectionReason: p.rejectionReason,
        items: (p.items ?? []).map(it => ({
          id: it.id,
          name: it.item?.name ?? it.itemName,
          batchNo: it.batchNo,
          expiryDate: it.expiryDate,
          quantity: Number(it.quantity ?? 0),
          purchasePrice: Number(it.purchasePrice ?? 0),
          salePrice: Number(it.salePrice ?? 0),
        })),
      });
    }
    return out.sort((a, b) => (b.purchaseDate || '').localeCompare(a.purchaseDate || ''));
  }, [drugRes, itemRes]);

  const typeMatches = (r: ApprovalRow) => typeFilter === 'ALL' || r.type === typeFilter;
  const pending = rows.filter(r => r.status === 'PENDING' && typeMatches(r));
  const completed = rows.filter(r => r.status !== 'PENDING' && typeMatches(r));
  const activeData = tab === 'pending' ? pending : completed;
  const isLoading = drugsLoading || itemsLoading;
  const busy = approvingDrug || rejectingDrug || approvingItem || rejectingItem;

  const statusClass = (s: PurchaseStatus) => {
    if (s === 'APPROVED') return styles.statusApproved;
    if (s === 'REJECTED') return styles.statusRejected;
    return styles.statusPending;
  };

  const refresh = () => { refetchDrugs(); refetchItems(); };

  const handleApprove = async (row: ApprovalRow) => {
    try {
      if (row.type === 'DRUG') await approveDrug(row.id).unwrap();
      else await approveItem(row.id).unwrap();
      toast.success(`${row.type === 'DRUG' ? 'Drug' : 'Item'} purchase approved and added to stock`);
      setViewing(null);
      refresh();
    } catch (err: any) {
      toast.error(err?.data?.message || 'Failed to approve purchase');
    }
  };

  const handleReject = async (row: ApprovalRow) => {
    if (!rejectReason.trim()) { toast.error('Reason is required'); return; }
    try {
      if (row.type === 'DRUG') await rejectDrug({ id: row.id, reason: rejectReason }).unwrap();
      else await rejectItem({ id: row.id, reason: rejectReason }).unwrap();
      toast.success('Purchase rejected');
      setShowReject(false);
      setRejectReason('');
      setViewing(null);
      refresh();
    } catch (err: any) {
      toast.error(err?.data?.message || 'Failed to reject purchase');
    }
  };

  const openView = (row: ApprovalRow) => {
    setViewing(row);
    setShowReject(false);
    setRejectReason('');
  };

  const columns = useMemo<SmartColumn<ApprovalRow>[]>(() => [
    {
      header: 'Type',
      render: (r) => (
        <span className={`${styles.statusBadge} ${r.type === 'DRUG' ? styles.typeDrug : styles.typeItem}`}>
          {r.type === 'DRUG' ? 'Drug' : 'Item'}
        </span>
      ),
    },
    { header: 'Invoice No', accessor: 'invoiceNo', sortable: true, render: (r) => r.invoiceNo || '-' },
    { header: 'Purchase Date', accessor: 'purchaseDate', sortable: true, render: (r) => formatDate(r.purchaseDate) },
    { header: 'Items', render: (r) => r.itemCount, textAlign: 'right' },
    { header: 'Total Qty', render: (r) => r.totalQty, textAlign: 'right' },
    { header: 'Total Cost', render: (r) => money(r.totalCost), textAlign: 'right' },
    {
      header: 'Status',
      render: (r) => <span className={`${styles.statusBadge} ${statusClass(r.status)}`}>{r.status}</span>,
    },
    {
      header: 'Actions',
      textAlign: 'center',
      render: (r) => (
        <span className={styles.actionBtns}>
          <button className={styles.actionView} onClick={() => openView(r)} title="View"><MdVisibility /></button>
        </span>
      ),
    },
  ], []);

  return (
    <div className={styles.page}>
      <div className={styles.pageTitle}><h2>Purchase Approvals</h2></div>

      <div className={styles.filterBar}>
        <label htmlFor="purchase-type-filter" className={styles.filterLabel}>Purchase Type</label>
        <select
          id="purchase-type-filter"
          className={styles.filterSelect}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
        >
          <option value="ALL">All Purchases</option>
          <option value="DRUG">Drug Purchases</option>
          <option value="ITEM">Item Purchases</option>
        </select>
      </div>

      <div className={styles.tabs}>
        <button className={`${styles.tab} ${tab === 'pending' ? styles.tabActive : ''}`} onClick={() => setTab('pending')}>
          Pending Approval <span className={styles.tabCount}>{pending.length}</span>
        </button>
        <button className={`${styles.tab} ${tab === 'completed' ? styles.tabActive : ''}`} onClick={() => setTab('completed')}>
          Completed <span className={styles.tabCount}>{completed.length}</span>
        </button>
      </div>

      <SmartTable
        title=""
        data={activeData}
        columns={columns}
        isLoading={isLoading}
        rowKey={(r) => `${r.type}-${r.id}`}
        withSearch
        withPagination
        withRowNumbers
        defaultPageSize={25}
        emptyMessage={tab === 'pending' ? 'No pending purchases to approve.' : 'No completed approvals.'}
      />

      {viewing && (
        <div className={styles.modalOverlay} onClick={() => setViewing(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>{viewing.type === 'DRUG' ? 'Drug' : 'Item'} Purchase Details</h3>
              <button className={styles.formCloseBtn} onClick={() => setViewing(null)}><MdClose /></button>
            </div>
            <div className={styles.modalBody}>
              <table className={styles.detailTable}><tbody>
                <tr>
                  <td className={styles.detailLabel}>Invoice No</td><td className={styles.detailValue}>{viewing.invoiceNo || '-'}</td>
                  <td className={styles.detailLabel}>Purchase Date</td><td className={styles.detailValue}>{formatDate(viewing.purchaseDate)}</td>
                </tr>
                <tr>
                  <td className={styles.detailLabel}>Type</td><td className={styles.detailValue}>{viewing.type === 'DRUG' ? 'Drug' : 'Item'}</td>
                  <td className={styles.detailLabel}>Status</td>
                  <td className={styles.detailValue}><span className={`${styles.statusBadge} ${statusClass(viewing.status)}`}>{viewing.status}</span></td>
                </tr>
                {viewing.rejectionReason && (
                  <tr><td className={styles.detailLabel}>Rejection Reason</td><td className={styles.detailValue} colSpan={3} style={{ color: '#d32f2f' }}>{viewing.rejectionReason}</td></tr>
                )}
              </tbody></table>

              {viewing.items.length > 0 && (
                <div className={styles.itemsTableWrap}>
                  <table className={styles.itemsTable}>
                    <thead><tr>
                      <th className={styles.colDrugHeader}>{viewing.type === 'DRUG' ? 'Drug' : 'Item'}</th>
                      <th>Batch No</th>
                      <th>Expiry</th>
                      <th>Qty</th>
                      <th>Purchase Price</th>
                      <th>Sale Price</th>
                      <th>Total</th>
                    </tr></thead>
                    <tbody>
                      {viewing.items.map((it) => (
                        <tr key={it.id}>
                          <td className={styles.colDrug}>{it.name}</td>
                          <td>{it.batchNo || '-'}</td>
                          <td>{formatDate(it.expiryDate)}</td>
                          <td>{it.quantity}</td>
                          <td>{money(it.purchasePrice)}</td>
                          <td>{money(it.salePrice)}</td>
                          <td>{money(it.purchasePrice * it.quantity)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {tab === 'pending' && viewing.status === 'PENDING' && showReject && (
                <div style={{ marginTop: 8 }}>
                  <label style={{ fontWeight: 500, fontSize: 12, display: 'block', marginBottom: 2 }}>Rejection Reason *</label>
                  <textarea className={styles.richTextarea} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="Enter reason for rejection..." />
                </div>
              )}
            </div>

            {tab === 'pending' && viewing.status === 'PENDING' ? (
              <div className={styles.modalFooter}>
                {showReject ? (
                  <>
                    <button className={styles.closeBtn} onClick={() => { setShowReject(false); setRejectReason(''); }}>Back</button>
                    <button className={styles.btnReject} onClick={() => handleReject(viewing)} disabled={busy}><MdCancel /> {busy ? 'Working...' : 'Confirm Reject'}</button>
                  </>
                ) : (
                  <>
                    <button className={styles.btnReject} onClick={() => setShowReject(true)}><MdCancel /> Reject</button>
                    <button className={styles.btnApprove} onClick={() => handleApprove(viewing)} disabled={busy}><MdCheckCircle /> {busy ? 'Working...' : 'Approve'}</button>
                  </>
                )}
              </div>
            ) : (
              <div className={styles.modalFooter}>
                <button className={styles.closeBtn} onClick={() => setViewing(null)}>Close</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
