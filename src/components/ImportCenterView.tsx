import React, {useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileKey2,
  FileText,
  FolderArchive,
  KeyRound,
  Lock,
  Plus,
  Upload,
} from 'lucide-react';
import {
  IndianPasswordProfile,
  PdfParseResult,
  generateIndianBankPasswordCandidates,
  parsePdfStatementFile,
} from '../lib/pdfStatementParser';
import {
  BackupImportResult,
  generateSampleSmsBackupXml,
  importBackupFile,
} from '../lib/backupImporter';
import {
  ParsedTransaction,
  SpendCategory,
  StatementImportRecord,
} from '../types/finance';
import {BUDGETABLE_CATEGORIES} from '../data/initialFinanceState';
import {formatINR, formatShortDate} from '../lib/formatters';

interface ImportCenterViewProps {
  statementHistory: StatementImportRecord[];
  onImportTransactions: (
    txns: ParsedTransaction[],
    record?: StatementImportRecord,
  ) => void;
  onGoToDashboard: () => void;
}

type ImportMode = 'pdf' | 'backup' | 'manual';

export const ImportCenterView: React.FC<ImportCenterViewProps> = ({
  statementHistory,
  onImportTransactions,
  onGoToDashboard,
}) => {
  const [mode, setMode] = useState<ImportMode>('pdf');

  // PDF Statement state
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfPassword, setPdfPassword] = useState('');
  const [showAutoUnlock, setShowAutoUnlock] = useState(false);
  const [profile, setProfile] = useState<IndianPasswordProfile>({
    firstName: '',
    dobDDMMYYYY: '',
    customerId: '',
    panNumber: '',
  });
  const [isReadingPdf, setIsReadingPdf] = useState(false);
  const [pdfResult, setPdfResult] = useState<PdfParseResult | null>(null);
  const [selectedPdfTxnIds, setSelectedPdfTxnIds] = useState<Set<string>>(
    new Set(),
  );
  const [showRawPdfText, setShowRawPdfText] = useState(false);
  const [pdfSaved, setPdfSaved] = useState(false);

  // SMS / WhatsApp Backup state
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [isReadingBackup, setIsReadingBackup] = useState(false);
  const [backupResult, setBackupResult] = useState<BackupImportResult | null>(
    null,
  );
  const [selectedBackupIds, setSelectedBackupIds] = useState<Set<string>>(
    new Set(),
  );
  const [backupSaved, setBackupSaved] = useState(false);

  // Manual Entry state
  const [manualBank, setManualBank] = useState('HDFC Bank');
  const [manualMask, setManualMask] = useState('4821');
  const [manualType, setManualType] = useState<'bank' | 'credit_card'>('bank');
  const [manualDirection, setManualDirection] = useState<'debit' | 'credit'>(
    'debit',
  );
  const [manualAmount, setManualAmount] = useState('');
  const [manualBalance, setManualBalance] = useState('');
  const [manualMerchant, setManualMerchant] = useState('');
  const [manualCategory, setManualCategory] =
    useState<SpendCategory>('Food & Dining');
  const [manualSavedNotice, setManualSavedNotice] = useState(false);

  const candidates = generateIndianBankPasswordCandidates(profile);

  const runPdfRead = async (file: File, password?: string) => {
    setIsReadingPdf(true);
    setPdfSaved(false);
    setShowRawPdfText(false);
    try {
      const parsed = await parsePdfStatementFile(
        file,
        password?.trim() || undefined,
        candidates.length > 0 ? profile : undefined,
      );
      setPdfResult(parsed);
      setSelectedPdfTxnIds(new Set(parsed.transactions.map((t) => t.id)));
      if (
        parsed.status === 'password_required' ||
        parsed.status === 'wrong_password'
      ) {
        setShowAutoUnlock(true);
      }
    } finally {
      setIsReadingPdf(false);
    }
  };

  const handlePdfPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPdfFile(file);
    setPdfPassword('');
    void runPdfRead(file);
    // Reset input value so selecting the same file again re-triggers onChange
    e.target.value = '';
  };

  const handlePdfUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile) return;
    void runPdfRead(pdfFile, pdfPassword);
  };

  const handleSavePdfImport = () => {
    if (!pdfResult || pdfResult.status !== 'success') return;
    const chosen = pdfResult.transactions.filter((t) =>
      selectedPdfTxnIds.has(t.id),
    );
    const record: StatementImportRecord | undefined = pdfResult.importRecord
      ? {
          ...pdfResult.importRecord,
          transactionsImported: chosen.length,
        }
      : undefined;
    onImportTransactions(chosen, record);
    setPdfSaved(true);
  };

  const handleBackupPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsReadingBackup(true);
    setBackupSaved(false);
    try {
      const res = await importBackupFile(file);
      setBackupResult(res);
      setSelectedBackupIds(new Set(res.transactions.map((t) => t.id)));
    } finally {
      setIsReadingBackup(false);
      e.target.value = '';
    }
  };

  const handleSaveBackupImport = () => {
    if (!backupResult) return;
    const chosen = backupResult.transactions.filter((t) =>
      selectedBackupIds.has(t.id),
    );
    if (chosen.length === 0) return;
    onImportTransactions(chosen);
    setBackupSaved(true);
  };

  const handleDownloadSampleXml = () => {
    const xml = generateSampleSmsBackupXml();
    const blob = new Blob([xml], {type: 'application/xml'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-android-sms-backup.xml';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number.parseFloat(manualAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const bal = manualBalance.trim()
      ? Number.parseFloat(manualBalance)
      : undefined;
    const digits = manualMask.replace(/[^0-9]/g, '').slice(-4) || '0000';

    const txn: ParsedTransaction = {
      id: `manual_${Date.now()}`,
      timestampIso: new Date().toISOString(),
      bankName: manualBank.trim() || 'Indian Bank',
      accountMask: `XX${digits}`,
      accountType: manualType,
      direction: manualDirection,
      amount: amt,
      availableBalance:
        bal !== undefined && Number.isFinite(bal) && manualType === 'bank'
          ? bal
          : undefined,
      merchant: manualMerchant.trim() || 'Manual Entry',
      category:
        manualDirection === 'credit' ? 'Salary & Income' : manualCategory,
      rail: manualType === 'credit_card' ? 'CARD' : 'UPI',
      source: 'manual',
      rawSnippet: manualMerchant.trim() || 'Manual Entry',
      matchedRuleId: 'MANUAL',
      confidence: 1,
    };

    onImportTransactions([txn]);
    setManualAmount('');
    setManualMerchant('');
    setManualSavedNotice(true);
    setTimeout(() => setManualSavedNotice(false), 3000);
  };

  const togglePdfTxn = (id: string) => {
    setSelectedPdfTxnIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleBackupTxn = (id: string) => {
    setSelectedBackupIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">
            Import Your Financial Data
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Upload bank PDF statements or your Android SMS / WhatsApp backup
            file. Everything is read directly on your device.
          </p>
        </div>

        {/* Clean 3-option segmented switcher */}
        <div className="inline-flex items-center p-1 bg-slate-200/70 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('pdf')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
              mode === 'pdf'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bank &amp; Card PDFs
          </button>
          <button
            type="button"
            onClick={() => setMode('backup')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
              mode === 'backup'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            SMS &amp; WhatsApp Backups
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[38px] ${
              mode === 'manual'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Add Manually
          </button>
        </div>
      </div>

      {/* MODE 1: BANK & CREDIT CARD PDF STATEMENTS */}
      {mode === 'pdf' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
              <input
                ref={pdfInputRef}
                type="file"
                accept="application/pdf,.pdf"
                onChange={handlePdfPick}
                className="hidden"
              />

              <button
                type="button"
                disabled={isReadingPdf}
                onClick={() => pdfInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/80 transition-colors p-7 text-center disabled:opacity-60"
              >
                <Upload className="w-7 h-7 text-emerald-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-900">
                  {isReadingPdf
                    ? 'Reading PDF statement...'
                    : pdfFile
                      ? pdfFile.name
                      : 'Choose Bank or Card PDF Statement'}
                </p>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Supports password-protected e-statements from HDFC, ICICI,
                  SBI, Axis, Kotak, IDFC &amp; Credit Cards
                </p>
              </button>

              {pdfFile &&
                (pdfResult?.status === 'password_required' ||
                  pdfResult?.status === 'wrong_password') && (
                  <form
                    onSubmit={handlePdfUnlock}
                    className="pt-4 border-t border-slate-100 space-y-3"
                  >
                    <div className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 rounded-lg p-3">
                      <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                      <span>{pdfResult.errorMessage}</span>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={pdfPassword}
                        onChange={(e) => setPdfPassword(e.target.value)}
                        placeholder="Enter PDF password"
                        autoFocus
                        className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-600 focus:outline-none min-h-[44px]"
                      />
                      <button
                        type="submit"
                        disabled={isReadingPdf}
                        className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[44px]"
                      >
                        {isReadingPdf ? 'Opening...' : 'Open PDF'}
                      </button>
                    </div>
                  </form>
                )}

              {pdfResult?.status === 'error' && (
                <div className="flex items-start gap-2.5 text-xs text-rose-800 bg-rose-50 rounded-lg p-3.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{pdfResult.errorMessage}</span>
                </div>
              )}

              {/* Optional Collapsible Password Formula Helper */}
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAutoUnlock((prev) => !prev)}
                  className="w-full flex items-center justify-between text-xs font-medium text-slate-600 hover:text-slate-900 py-1.5"
                >
                  <span className="inline-flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-slate-500" />
                    <span>Auto-try common Indian bank PDF passwords</span>
                  </span>
                  {showAutoUnlock ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showAutoUnlock && (
                  <div className="mt-3 space-y-3">
                    <p className="text-xs text-slate-500">
                      Most Indian banks use your Name + Birthday (DDMM),
                      Customer ID, or PAN. Enter any details you remember to try
                      them automatically on your device.
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={profile.firstName}
                        onChange={(e) =>
                          setProfile({...profile, firstName: e.target.value})
                        }
                        placeholder="First name"
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-emerald-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={profile.dobDDMMYYYY}
                        onChange={(e) =>
                          setProfile({...profile, dobDDMMYYYY: e.target.value})
                        }
                        placeholder="DOB (DDMMYYYY)"
                        className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-emerald-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={profile.customerId}
                        onChange={(e) =>
                          setProfile({...profile, customerId: e.target.value})
                        }
                        placeholder="Customer ID / CRN"
                        className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs focus:border-emerald-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={profile.panNumber}
                        onChange={(e) =>
                          setProfile({...profile, panNumber: e.target.value})
                        }
                        placeholder="PAN (optional)"
                        className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs uppercase focus:border-emerald-600 focus:outline-none"
                      />
                    </div>
                    {pdfFile && candidates.length > 0 && (
                      <button
                        type="button"
                        disabled={isReadingPdf}
                        onClick={() => void runPdfRead(pdfFile)}
                        className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-medium text-white hover:bg-emerald-500 transition-colors min-h-[38px]"
                      >
                        Try {candidates.length} Bank Password Formats
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {statementHistory.length > 0 && (
              <div className="rounded-2xl bg-white border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Previously Imported Statements
                </h3>
                <div className="divide-y divide-slate-100">
                  {statementHistory.slice(0, 6).map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-800 truncate">
                          {item.fileName}
                        </p>
                        <p className="text-slate-500">
                          {item.bankName} · {item.transactionsImported} entries
                        </p>
                      </div>
                      <span className="text-slate-400 shrink-0">
                        {formatShortDate(item.importedAtIso)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Preview of Extracted PDF Data */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6">
            {!pdfResult || pdfResult.status !== 'success' ? (
              <div className="py-16 text-center space-y-2">
                <FileKey2 className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">
                  Your extracted transactions will appear here
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Select a bank or credit card PDF statement on the left to read
                  its pages, closing balance, and transactions locally.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {pdfResult.bankName}{' '}
                      <span className="font-mono text-sm font-normal text-slate-500">
                        {pdfResult.accountMask}
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Read {pdfResult.pageCount}{' '}
                      {pdfResult.pageCount === 1 ? 'page' : 'pages'} · Found{' '}
                      {pdfResult.transactions.length} transactions
                      {pdfResult.unlockedWithHint
                        ? ` · Unlocked via ${pdfResult.unlockedWithHint}`
                        : ''}
                    </p>
                  </div>

                  {(pdfResult.closingBalance !== undefined ||
                    pdfResult.totalAmountDue !== undefined) && (
                    <div className="text-right">
                      <p className="text-xs text-slate-500">
                        {pdfResult.isCardStatement
                          ? 'Total Amount Due'
                          : 'Closing Balance'}
                      </p>
                      <p className="font-mono tabular-nums text-base font-bold text-emerald-700">
                        {formatINR(
                          pdfResult.closingBalance ??
                            pdfResult.totalAmountDue ??
                            0,
                        )}
                      </p>
                    </div>
                  )}
                </div>

                {pdfResult.transactions.length > 0 ? (
                  <div className="divide-y divide-slate-100 max-h-[360px] overflow-y-auto border border-slate-100 rounded-xl">
                    {pdfResult.transactions.map((txn) => {
                      const checked = selectedPdfTxnIds.has(txn.id);
                      return (
                        <label
                          key={txn.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 text-xs cursor-pointer hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => togglePdfTxn(txn.id)}
                              className="w-4 h-4 rounded accent-emerald-600 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 truncate">
                                {txn.merchant}
                              </p>
                              <p className="text-slate-500 mt-0.5">
                                {formatShortDate(txn.timestampIso)} ·{' '}
                                {txn.category}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`font-mono tabular-nums font-semibold shrink-0 ${
                              txn.direction === 'credit'
                                ? 'text-emerald-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {txn.direction === 'credit' ? '+' : '-'}
                            {formatINR(txn.amount)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900 space-y-2">
                    <p className="font-medium">
                      PDF opened and read ({pdfResult.rawPreviewLines.length}{' '}
                      text lines found), but no standard dated transaction rows
                      matched automatically.
                    </p>
                    <p className="text-amber-800">
                      You can inspect the extracted text below, or download the
                      CSV/Excel statement from your NetBanking portal and upload
                      it in the SMS &amp; Backups tab.
                    </p>
                  </div>
                )}

                {/* Collapsible raw extracted text so user can verify PDF was genuinely read */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowRawPdfText((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>
                      {showRawPdfText
                        ? 'Hide text read from PDF'
                        : `View text read from PDF (${pdfResult.rawPreviewLines.length} lines)`}
                    </span>
                  </button>
                  {showRawPdfText && (
                    <pre className="mt-2.5 rounded-lg bg-slate-50 border border-slate-200 p-3 text-[11px] font-mono text-slate-700 max-h-48 overflow-auto whitespace-pre-wrap">
                      {pdfResult.rawPreviewLines.join('\n')}
                    </pre>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  {pdfSaved ? (
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        Saved to your dashboard
                      </span>
                      <button
                        type="button"
                        onClick={onGoToDashboard}
                        className="text-xs font-semibold text-slate-900 underline"
                      >
                        View Dashboard
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">
                      {selectedPdfTxnIds.size} of {pdfResult.transactions.length}{' '}
                      selected
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={
                      pdfSaved ||
                      (selectedPdfTxnIds.size === 0 &&
                        pdfResult.closingBalance === undefined)
                    }
                    onClick={handleSavePdfImport}
                    className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    {pdfSaved
                      ? 'Added to Dashboard'
                      : `Add ${selectedPdfTxnIds.size} Transactions`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 2: BULK SMS, WHATSAPP & BANK CSV BACKUPS */}
      {mode === 'backup' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
              <input
                ref={backupInputRef}
                type="file"
                accept=".xml,.txt,.csv,.json,text/xml,application/xml,text/plain,text/csv,application/json"
                onChange={handleBackupPick}
                className="hidden"
              />

              <button
                type="button"
                disabled={isReadingBackup}
                onClick={() => backupInputRef.current?.click()}
                className="w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100/80 transition-colors p-7 text-center disabled:opacity-60"
              >
                <FolderArchive className="w-7 h-7 text-emerald-600 mx-auto mb-3" />
                <p className="text-sm font-semibold text-slate-900">
                  {isReadingBackup
                    ? 'Scanning backup file...'
                    : 'Upload SMS, WhatsApp, or CSV Backup'}
                </p>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Scans thousands of messages at once and automatically skips
                  OTPs and promotional spam
                </p>
              </button>

              {backupResult?.errorMessage && (
                <div className="flex items-start gap-2.5 text-xs text-rose-800 bg-rose-50 rounded-lg p-3">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{backupResult.errorMessage}</span>
                </div>
              )}

              <div className="space-y-3 pt-2 border-t border-slate-100 text-xs text-slate-600">
                <p className="font-semibold text-slate-900">
                  How to export from your Android phone
                </p>
                <div className="space-y-2 leading-relaxed">
                  <p>
                    <strong className="text-slate-800">SMS Backup (.xml):</strong>{' '}
                    Install <em>SMS Backup &amp; Restore</em> on Android, tap
                    Back Up Now, and upload the saved <code className="font-mono">.xml</code>{' '}
                    file here.
                  </p>
                  <p>
                    <strong className="text-slate-800">WhatsApp (.txt):</strong>{' '}
                    Open your bank&apos;s WhatsApp chat → Menu → More → Export
                    Chat (Without Media) and upload the <code className="font-mono">.txt</code>{' '}
                    file.
                  </p>
                  <p>
                    <strong className="text-slate-800">NetBanking (.csv):</strong>{' '}
                    Download your account statement as CSV from HDFC, ICICI,
                    SBI, or Axis and upload it directly.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadSampleXml}
                  className="inline-flex items-center gap-1.5 text-emerald-700 hover:text-emerald-900 font-medium pt-1"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download sample Android SMS backup (.xml) to test</span>
                </button>
              </div>
            </div>
          </div>

          {/* Right: Bulk Backup Scan Results */}
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6">
            {!backupResult || backupResult.errorMessage ? (
              <div className="py-16 text-center space-y-2">
                <FolderArchive className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-700">
                  No backup file scanned yet
                </p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Upload an Android SMS XML backup, WhatsApp exported chat, or
                  bank CSV statement to automatically compile your balances.
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {backupResult.fileName}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {backupResult.formatDetected} · Scanned{' '}
                      {backupResult.totalMessagesScanned.toLocaleString('en-IN')}{' '}
                      messages · Skipped {backupResult.otpOrSpamSkipped}{' '}
                      OTPs/promos
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-sm font-semibold text-emerald-700">
                    {backupResult.transactions.length} transactions found
                  </span>
                </div>

                {backupResult.transactions.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 p-6 text-center text-xs text-slate-600">
                    No Indian bank debit, credit, UPI, or card transactions were
                    found in this file.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto border border-slate-100 rounded-xl">
                    {backupResult.transactions.map((txn) => {
                      const checked = selectedBackupIds.has(txn.id);
                      return (
                        <label
                          key={txn.id}
                          className="px-4 py-3 flex items-center justify-between gap-3 text-xs cursor-pointer hover:bg-slate-50"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleBackupTxn(txn.id)}
                              className="w-4 h-4 rounded accent-emerald-600 shrink-0"
                            />
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 truncate">
                                {txn.merchant}
                              </p>
                              <p className="text-slate-500 mt-0.5">
                                {txn.bankName} {txn.accountMask} ·{' '}
                                {formatShortDate(txn.timestampIso)} ·{' '}
                                {txn.category}
                              </p>
                            </div>
                          </div>
                          <span
                            className={`font-mono tabular-nums font-semibold shrink-0 ${
                              txn.direction === 'credit'
                                ? 'text-emerald-700'
                                : txn.direction === 'bill_due'
                                  ? 'text-amber-700'
                                  : 'text-slate-900'
                            }`}
                          >
                            {txn.direction === 'credit'
                              ? '+'
                              : txn.direction === 'bill_due'
                                ? 'Due '
                                : '-'}
                            {formatINR(txn.amount)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  {backupSaved ? (
                    <div className="flex items-center gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        Imported to your dashboard
                      </span>
                      <button
                        type="button"
                        onClick={onGoToDashboard}
                        className="text-xs font-semibold text-slate-900 underline"
                      >
                        View Dashboard
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-500">
                      Banks found:{' '}
                      {backupResult.detectedBanks.join(', ') || 'None'}
                    </span>
                  )}

                  <button
                    type="button"
                    disabled={backupSaved || selectedBackupIds.size === 0}
                    onClick={handleSaveBackupImport}
                    className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                  >
                    {backupSaved
                      ? 'Imported'
                      : `Import ${selectedBackupIds.size} Transactions`}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 3: SIMPLE MANUAL ENTRY */}
      {mode === 'manual' && (
        <form
          onSubmit={handleManualSubmit}
          className="max-w-xl rounded-2xl bg-white border border-slate-200 p-6 space-y-5"
        >
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Add a Transaction or Account Balance
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quickly log a cash, UPI, or bank transaction without uploading a
              file.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Bank / Card Issuer
              </label>
              <input
                type="text"
                value={manualBank}
                onChange={(e) => setManualBank(e.target.value)}
                placeholder="e.g. HDFC Bank, SBI, ICICI"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Last 4 Digits
              </label>
              <input
                type="text"
                maxLength={4}
                value={manualMask}
                onChange={(e) => setManualMask(e.target.value)}
                placeholder="4821"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Account Type
              </label>
              <select
                value={manualType}
                onChange={(e) =>
                  setManualType(e.target.value as 'bank' | 'credit_card')
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
              >
                <option value="bank">Bank Account</option>
                <option value="credit_card">Credit Card</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Type
              </label>
              <select
                value={manualDirection}
                onChange={(e) =>
                  setManualDirection(e.target.value as 'debit' | 'credit')
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
              >
                <option value="debit">Money Spent (Debit)</option>
                <option value="credit">Money Received (Credit)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Amount (INR)
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={manualAmount}
                onChange={(e) => setManualAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Updated Account Balance (optional)
              </label>
              <input
                type="number"
                step="0.01"
                value={manualBalance}
                onChange={(e) => setManualBalance(e.target.value)}
                placeholder="Current balance"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Merchant or Note
              </label>
              <input
                type="text"
                required
                value={manualMerchant}
                onChange={(e) => setManualMerchant(e.target.value)}
                placeholder="e.g. Swiggy, Rent, Salary"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Category
              </label>
              <select
                value={manualCategory}
                onChange={(e) =>
                  setManualCategory(e.target.value as SpendCategory)
                }
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-emerald-600 focus:outline-none min-h-[42px]"
              >
                {BUDGETABLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2">
            {manualSavedNotice ? (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Added to your dashboard
              </span>
            ) : (
              <span />
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 transition-colors min-h-[44px]"
            >
              <Plus className="w-4 h-4" />
              <span>Save Entry</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
