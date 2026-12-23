"use client";

import { useEffect, useMemo, useRef, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { gridLocale, gridTheme } from '@/lib/grid';
import { AllCommunityModule, type ColDef, type GridApi, type ICellRendererParams } from 'ag-grid-community';
import CIcon from '@coreui/icons-react';
import { cilChevronRight } from '@coreui/icons';
import { FileStatusPill } from './file-status';
import { thaiDate } from './thai-date';

export type SearchDocument = { kind: string; snapshot: string; id: string; number: string; numberYear: number; type: string; subject: string; documentDate: string; ownerId: string;
  ownerName?: string | null; confidential?: boolean; cancelled?: boolean; pdfPending?: boolean; pdfWaived?: boolean; canRead?: boolean };
export type SearchSort = { sort: 'number' | 'documentDate' | 'subject' | 'ownerId' | 'type'; direction: 'asc' | 'desc' };
const modules = [AllCommunityModule];
// Kit theme; subjects wrap, so rows grow from the kit's 72px baseline.
const theme = gridTheme();
const compactBelow = 740;
// The server sorts the entire authorized result before selecting a page.
// Keep that order instead of sorting just the twenty loaded rows in the browser.
const defaults: ColDef<SearchDocument> = {
  sortable: true, resizable: false, suppressMovable: true, suppressHeaderMenuButton: true,
  wrapText: true, autoHeight: true, comparator: () => 0,
  sortingOrder: ['asc', 'desc'], cellClass: 'search-grid-cell',
};

export default function SearchGrid({ documents, pending, ordering, onSort, onOpen, viewerStaffId }: {
  documents: SearchDocument[]; pending: boolean; ordering: SearchSort; viewerStaffId: string;
  onSort: (ordering: SearchSort) => void; onOpen: (document: SearchDocument) => void;
}) {
  const api = useRef<GridApi<SearchDocument> | null>(null);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    api.current?.applyColumnState({ defaultState: { sort: null }, state: [{ colId: ordering.sort, sort: ordering.direction }] });
  }, [ordering]);
  const columns = useMemo<ColDef<SearchDocument>[]>(() => {
    const owner = (data: SearchDocument) => data.ownerId === viewerStaffId ? 'คุณ' : data.ownerName || data.ownerId;
    const subject = (data: SearchDocument) => data.canRead === false ? 'หนังสือลับ · สงวนชื่อเรื่อง' : data.subject;
    const action = (data: SearchDocument) => data.canRead === false ? <span>เฉพาะเจ้าของอ่านได้</span>
      : <button className="btn btn-sm btn-outline-primary search-detail-action" type="button" disabled={pending} aria-label={`ดูรายละเอียด ${data.number}`} onClick={() => onOpen(data)}>ดูรายละเอียด<CIcon icon={cilChevronRight} size="sm" aria-hidden="true" /></button>;
    return [
      { field: 'number', headerName: 'เลขหนังสือ', flex: compact ? 0.9 : 1.35, minWidth: compact ? 104 : 124,
        cellRenderer: ({ data }: ICellRendererParams<SearchDocument>) => {
          if (!data) return null;
          const label = <><strong>{data.number}</strong><small>ปี {data.numberYear}</small></>;
          const number = data.canRead === false ? <span className="document-number">{label}</span>
            : <button className="document-number search-number-link" type="button" disabled={pending} aria-label={`${data.number} · ปี ${data.numberYear} · ${data.subject}`} onClick={() => onOpen(data)}>{label}</button>;
          return compact ? <div>{number}<small>{thaiDate(data.documentDate)}</small></div> : number;
        },
        suppressKeyboardEvent: ({ event }) => event.key === 'Tab' && event.target instanceof HTMLButtonElement,
      },
      { field: 'documentDate', headerName: 'วันที่', flex: 0.9, minWidth: 94, hide: compact,
        valueFormatter: ({ value }) => typeof value === 'string' ? thaiDate(value) : '',
      },
      { field: 'subject', headerName: 'เรื่อง', flex: compact ? 1.5 : 2.7, minWidth: compact ? 130 : 150, cellClass: 'search-grid-cell search-subject-cell',
        valueFormatter: ({ data, value }) => data ? subject(data) : value,
        cellRenderer: compact ? ({ data }: ICellRendererParams<SearchDocument>) => data && <div className="search-compact-details">
          <span>{subject(data)}</span><small>เจ้าของ: {owner(data)}</small>
          <div><FileStatusPill {...data} /></div><div>{action(data)}</div>
        </div> : undefined,
      },
      { field: 'ownerId', headerName: 'เจ้าของเอกสาร', flex: 1.2, minWidth: 108, hide: compact,
        headerTooltip: 'เรียงตามรหัสบุคลากร', valueFormatter: ({ data, value }) => data ? owner(data) : value,
      },
      { colId: 'status', headerName: 'สถานะไฟล์', flex: 1, minWidth: 116, hide: compact, sortable: false,
        cellRenderer: ({ data }: ICellRendererParams<SearchDocument>) => data && <FileStatusPill {...data} />,
      },
      { colId: 'actions', headerName: 'จัดการ', flex: 1, minWidth: 132, hide: compact, sortable: false,
        headerClass: 'search-actions-header', cellClass: 'search-grid-cell search-actions-cell',
        cellRenderer: ({ data }: ICellRendererParams<SearchDocument>) => data && action(data),
      },
    ];
  }, [compact, onOpen, pending, viewerStaffId]);

  return <div className="search-grid" role="region" aria-label="รายการหนังสือ" aria-busy={pending}>
    <AgGridReact<SearchDocument> modules={modules} theme={theme} rowData={documents} columnDefs={columns}
      defaultColDef={defaults} domLayout="autoHeight" rowHeight={72} rowClass="x-row-link"
      onRowClicked={event => { if (event.data && event.data.canRead !== false && !pending && !(event.event?.target instanceof Element && event.event.target.closest('button'))) onOpen(event.data); }} suppressMultiSort enableCellTextSelection ensureDomOrder
      getRowId={({ data }) => `${data.kind}:${data.snapshot}:${data.id}`}
      onGridReady={event => {
        api.current = event.api;
        event.api.applyColumnState({ defaultState: { sort: null }, state: [{ colId: ordering.sort, sort: ordering.direction }] });
      }}
      onGridSizeChanged={({ clientWidth }) => { if (clientWidth > 0) setCompact(clientWidth < compactBelow); }}
      onGridPreDestroyed={() => { api.current = null; }}
      onCellKeyDown={event => {
        if ('colDef' in event && event.colDef.field === 'number' && event.event instanceof KeyboardEvent && event.event.target instanceof HTMLElement && !event.event.target.closest('button') && event.event.key === 'Enter' && event.data && event.data.canRead !== false && !pending) onOpen(event.data);
      }}
      onSortChanged={event => {
        if (event.source === 'api') return;
        const column = event.api.getColumnState().find(column => column.sort);
        if (!column?.sort) return;
        const next = { sort: column.colId as SearchSort['sort'], direction: column.sort };
        if (next.sort !== ordering.sort || next.direction !== ordering.direction) onSort(next);
      }}
      localeText={{ ...gridLocale, noRowsToShow: 'ไม่พบหนังสือ' }}
    />
  </div>;
}
