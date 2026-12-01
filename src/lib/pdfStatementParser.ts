import * as pdfjsLib from 'pdfjs-dist';
import {ParsedTransaction, StatementImportRecord} from '../types/finance';
import {
  detectBankName,
  inferPaymentRail,
  inferSpendCategory,
  normalizeAccountMask,
} from './indianBankParser';
import {parseIndianNumber} from './formatters';

// Serve the copied worker file reliably from /public in both dev & production builds
if (typeof window !== 'undefined') {
  const baseUrl = import.meta.env.BASE_URL || '/';
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    `${baseUrl.replace(/\/$/, '')}/pdf.worker.min.mjs`,
    window.location.origin,
  ).toString();
} else {
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
}

export interface IndianPasswordProfile {
  firstName?: string;
  dobDDMMYYYY?: string;
  panNumber?: string;
  customerId?: string;
  mobileLast4?: string;
}

export interface PdfParseResult {
  status: 'success' | 'password_required' | 'wrong_password' | 'error';
  bankName?: string;
  accountMask?: string;
  isCardStatement?: boolean;
  pageCount?: number;
  extractedCharCount?: number;
  wasPasswordProtected?: boolean;
  unlockedWithHint?: string;
  openingBalance?: number;
  closingBalance?: number;
  totalAmountDue?: number;
  transactions: ParsedTransaction[];
  rawPreviewLines: string[];
  importRecord?: StatementImportRecord;
  errorMessage?: string;
}

interface PositionedChunk {
  x: number;
  str: string;
}

interface PositionedLine {
  y: number;
  text: string;
  chunks: PositionedChunk[];
}

export function generateIndianBankPasswordCandidates(
  profile: IndianPasswordProfile,
): Array<{label: string; value: string}> {
  const candidates: Array<{label: string; value: string}> = [];
  const seen = new Set<string>();

  const push = (label: string, value: string) => {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed)) return;
    seen.add(trimmed);
    candidates.push({label, value: trimmed});
  };

  const nameClean = (profile.firstName || '').replace(/[^a-zA-Z]/g, '');
  const first4Lower = nameClean.slice(0, 4).toLowerCase();
  const first4Upper = nameClean.slice(0, 4).toUpperCase();
  const dob = (profile.dobDDMMYYYY || '').replace(/[^0-9]/g, '');
  const dd = dob.slice(0, 2);
  const mm = dob.slice(2, 4);
  const yyyy = dob.slice(4, 8);
  const yy = dob.slice(6, 8);
  const ddmm = dd && mm ? `${dd}${mm}` : '';
  const ddmmyy = dd && mm && yy ? `${dd}${mm}${yy}` : '';

  if (profile.customerId) {
    push('Customer ID / CRN', profile.customerId);
  }
  if (first4Lower && ddmm) {
    push('First 4 letters + DDMM', `${first4Lower}${ddmm}`);
    push('FIRST 4 LETTERS + DDMM', `${first4Upper}${ddmm}`);
  }
  if (first4Lower && yyyy) {
    push('First 4 letters + YYYY', `${first4Lower}${yyyy}`);
    push('FIRST 4 LETTERS + YYYY', `${first4Upper}${yyyy}`);
  }
  if (dob.length === 8) {
    push('Date of birth (DDMMYYYY)', dob);
  }
  if (ddmmyy.length === 6) {
    push('Date of birth (DDMMYY)', ddmmyy);
  }
  if (profile.panNumber) {
    push('PAN (uppercase)', profile.panNumber.toUpperCase());
    push('PAN (lowercase)', profile.panNumber.toLowerCase());
  }
  if (first4Upper && profile.mobileLast4) {
    push('Name + Mobile last 4', `${first4Upper}${profile.mobileLast4}`);
    push('name + Mobile last 4', `${first4Lower}${profile.mobileLast4}`);
  }
  if (profile.mobileLast4 && ddmm) {
    push('Mobile last 4 + DDMM', `${profile.mobileLast4}${ddmm}`);
  }

  return candidates;
}

const MONTH_MAP: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

// Matches leading dates in Indian bank statements (with optional leading S.No. column):
// 01/11/26, 01/11/2026, 01-11-2026, 01.11.2026, 2026-11-01, 1 Nov 2026, 05-Nov-2026, Nov 14, 2026
const LEADING_DATE_REGEX =
  /^(?:\d{1,4}\s+)?(?:(\d{4})[/-](\d{1,2})[/-](\d{1,2})|(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})|(\d{1,2})[\s/.-]+(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s,/.-]+(\d{2,4})|(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*[\s]+(\d{1,2}),?\s+(\d{2,4}))\b/i;

export function parseFlexibleIndianDate(token: string): string | null {
  const m = LEADING_DATE_REGEX.exec(token.trim());
  if (!m) return null;

  let day = 1;
  let month = 0;
  let year = 2026;

  if (m[1] && m[2] && m[3]) {
    // YYYY-MM-DD
    year = Number(m[1]);
    month = Number(m[2]) - 1;
    day = Number(m[3]);
  } else if (m[4] && m[5] && m[6]) {
    // DD/MM/YYYY or DD.MM.YY
    day = Number(m[4]);
    month = Number(m[5]) - 1;
    year = Number(m[6]);
  } else if (m[7] && m[8] && m[9]) {
    // 05-Nov-2026 or 5 Nov 26
    day = Number(m[7]);
    month = MONTH_MAP[m[8].toLowerCase().slice(0, 3)] ?? 0;
    year = Number(m[9]);
  } else if (m[10] && m[11] && m[12]) {
    // Nov 14, 2026
    month = MONTH_MAP[m[10].toLowerCase().slice(0, 3)] ?? 0;
    day = Number(m[11]);
    year = Number(m[12]);
  }

  if (year < 100) year += 2000;
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const d = new Date(year, month, day, 12, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const AMOUNT_TOKEN_REGEX =
  /(?:Rs\.?|INR|₹)?\s?(-)?(\d{1,3}(?:,\d{2,3})*\.\d{2}|\d+\.\d{2})(?:\s*\(?(Cr|Dr)\)?)?/gi;

const NOISE_LINE_REGEX =
  /^(?:page\s+\d+|statement\s+of|hdfc\s+bank\s+limited|icici\s+bank|state\s+bank\s+of\s+india|axis\s+bank|kotak\s+mahindra|registered\s+office|branch\s*:|ifsc\s*:|micr\s*:|gstin|cin\s*:|note\s*:|this\s+is\s+a\s+computer|end\s+of\s+statement|date\s+narration|txn\s+date|value\s+date)/i;

interface DetectedColumns {
  debitX?: number;
  creditX?: number;
  balanceX?: number;
}

function detectTableColumns(lines: PositionedLine[]): DetectedColumns {
  for (const line of lines.slice(0, 60)) {
    const lower = line.text.toLowerCase();
    const looksLikeHeader =
      (lower.includes('date') || lower.includes('narration') || lower.includes('particulars') || lower.includes('description')) &&
      (lower.includes('debit') ||
        lower.includes('withdrawal') ||
        lower.includes('credit') ||
        lower.includes('deposit') ||
        lower.includes('balance'));

    if (!looksLikeHeader) continue;

    let debitX: number | undefined;
    let creditX: number | undefined;
    let balanceX: number | undefined;

    for (const chunk of line.chunks) {
      const t = chunk.str.toLowerCase();
      if (/withdrawal|debit|\bdr\b/.test(t) && debitX === undefined) {
        debitX = chunk.x;
      } else if (/deposit|credit|\bcr\b/.test(t) && creditX === undefined) {
        creditX = chunk.x;
      } else if (/balance|closing/.test(t) && balanceX === undefined) {
        balanceX = chunk.x;
      }
    }

    if (debitX !== undefined || creditX !== undefined) {
      return {debitX, creditX, balanceX};
    }
  }
  return {};
}

interface ExtractedAmount {
  value: number;
  tag?: 'CR' | 'DR';
  x?: number;
}

function extractAmountsWithX(
  chunks: PositionedChunk[],
  fallbackText: string,
): ExtractedAmount[] {
  const results: ExtractedAmount[] = [];

  if (chunks.length > 0) {
    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const nextChunk = chunks[i + 1];
      const combined =
        nextChunk && /^(Cr|Dr|\(Cr\)|\(Dr\))$/i.test(nextChunk.str.trim())
          ? `${chunk.str} ${nextChunk.str}`
          : chunk.str;

      AMOUNT_TOKEN_REGEX.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = AMOUNT_TOKEN_REGEX.exec(combined)) !== null) {
        const isNegative = Boolean(m[1]);
        const val = parseIndianNumber(m[2]);
        const explicitTag = m[3]
          ? (m[3].toUpperCase() as 'CR' | 'DR')
          : isNegative
            ? 'DR'
            : undefined;
        results.push({value: val, tag: explicitTag, x: chunk.x});
      }
    }
  }

  if (results.length === 0) {
    AMOUNT_TOKEN_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = AMOUNT_TOKEN_REGEX.exec(fallbackText)) !== null) {
      const isNegative = Boolean(m[1]);
      const val = parseIndianNumber(m[2]);
      const explicitTag = m[3]
        ? (m[3].toUpperCase() as 'CR' | 'DR')
        : isNegative
          ? 'DR'
          : undefined;
      results.push({value: val, tag: explicitTag});
    }
  }

  return results;
}

export function extractTransactionsFromPositionedLines(
  lines: PositionedLine[],
  fileName: string,
  meta: {
    pageCount: number;
    wasPasswordProtected: boolean;
    unlockedWithHint?: string;
  },
): PdfParseResult {
  const fullText = lines.map((l) => l.text).join('\n');
  const extractedCharCount = fullText.replace(/\s+/g, '').length;

  if (extractedCharCount < 30) {
    return {
      status: 'error',
      pageCount: meta.pageCount,
      extractedCharCount,
      transactions: [],
      rawPreviewLines: [],
      errorMessage:
        'This PDF appears to be a scanned image without selectable text. Download the digital PDF e-statement from your bank email or mobile banking app instead.',
    };
  }

  const bankName = detectBankName(
    `${fileName} ${fullText.slice(0, 2000)}`,
    'Indian Bank',
  );

  const isCardStatement =
    /credit\s*card|total\s*(?:amount\s*)?due|minimum\s*(?:amount\s*)?due|card\s*(?:no\.?|number)|credit\s*limit/i.test(
      fullText.slice(0, 3500),
    );

  const acctMatch =
    /(?:Account\s*(?:No\.?|Number)|A\/c\s*No\.?|Card\s*(?:No\.?|Number))\s*[:#-]?\s*([Xx*\d\s-]{6,24})/i.exec(
      fullText,
    );
  const accountMask = normalizeAccountMask(acctMatch?.[1] || '0000');

  const openingMatch =
    /(?:Opening\s*Balance|Brought\s*Forward|Previous\s*Balance)\s*[:=-]?\s*(?:Rs\.?|INR|₹)?\s?([\d,]+\.\d{2})/i.exec(
      fullText,
    );
  const openingBalance = openingMatch
    ? parseIndianNumber(openingMatch[1])
    : undefined;

  const closingMatch =
    /(?:Closing\s*Balance|Available\s*Balance|Clear\s*Balance|Net\s*Balance)\s*[:=-]?\s*(?:Rs\.?|INR|₹)?\s?([\d,]+\.\d{2})/i.exec(
      fullText,
    );
  const closingBalance = closingMatch
    ? parseIndianNumber(closingMatch[1])
    : undefined;

  const totalDueMatch =
    /(?:Total\s*(?:Amount\s*)?Due|Current\s*Outstanding|New\s*Balance)\s*[:=-]?\s*(?:Rs\.?|INR|₹)?\s?([\d,]+\.\d{2})/i.exec(
      fullText,
    );
  const totalAmountDue = totalDueMatch
    ? parseIndianNumber(totalDueMatch[1])
    : undefined;

  const columns = detectTableColumns(lines);

  // Group wrapped multi-line transactions into logical blocks starting with a date
  interface Block {
    dateIso: string;
    dateToken: string;
    textParts: string[];
    chunks: PositionedChunk[];
  }

  const blocks: Block[] = [];
  let activeBlock: Block | null = null;

  for (const line of lines) {
    const trimmed = line.text.trim();
    if (!trimmed) continue;

    if (NOISE_LINE_REGEX.test(trimmed)) {
      activeBlock = null;
      continue;
    }

    const dateMatch = LEADING_DATE_REGEX.exec(trimmed);
    const parsedIso = dateMatch ? parseFlexibleIndianDate(dateMatch[0]) : null;

    if (dateMatch && parsedIso) {
      activeBlock = {
        dateIso: parsedIso,
        dateToken: dateMatch[0],
        textParts: [trimmed.slice(dateMatch[0].length).trim()],
        chunks: [...line.chunks],
      };
      blocks.push(activeBlock);
    } else if (activeBlock && activeBlock.textParts.length < 4) {
      // Continuation line of wrapped Indian bank narration (e.g., UPI reference on line 2)
      activeBlock.textParts.push(trimmed);
      activeBlock.chunks.push(...line.chunks);
    }
  }

  interface RawParsedRow {
    dateIso: string;
    narration: string;
    rawSnippet: string;
    amount: number;
    runningBalance?: number;
    explicitDirection?: 'debit' | 'credit';
    amountX?: number;
  }

  const rawRows: RawParsedRow[] = [];

  for (const block of blocks) {
    const combinedText = block.textParts.join(' ').replace(/\s+/g, ' ').trim();
    if (
      /opening\s*balance|closing\s*balance|brought\s*forward|carried\s*forward|total\s+debit|total\s+credit|statement\s+summary/i.test(
        combinedText,
      )
    ) {
      continue;
    }

    const amounts = extractAmountsWithX(block.chunks, combinedText);
    if (amounts.length === 0) continue;

    let txnAmount = 0;
    let runningBalance: number | undefined;
    let explicitDirection: 'debit' | 'credit' | undefined;
    let amountX: number | undefined;

    if (amounts.length >= 3 && !isCardStatement) {
      // Often [Debit, Credit, Balance] where one of Debit/Credit is 0.00
      const lastThree = amounts.slice(-3);
      const [colA, colB, colBal] = lastThree;
      runningBalance = colBal.value;
      if (colA.value > 0 && colB.value === 0) {
        txnAmount = colA.value;
        explicitDirection = 'debit';
        amountX = colA.x;
      } else if (colB.value > 0 && colA.value === 0) {
        txnAmount = colB.value;
        explicitDirection = 'credit';
        amountX = colB.x;
      } else {
        txnAmount = colB.value > 0 ? colB.value : colA.value;
        amountX = colB.value > 0 ? colB.x : colA.x;
      }
    } else if (amounts.length === 2 && !isCardStatement) {
      // Typical HDFC / SBI / Axis Savings row: [Amount, Closing Balance]
      const [amtObj, balObj] = amounts;
      txnAmount = amtObj.value;
      runningBalance = balObj.value;
      amountX = amtObj.x;
      if (amtObj.tag === 'CR') explicitDirection = 'credit';
      if (amtObj.tag === 'DR') explicitDirection = 'debit';
    } else {
      // Single amount (Credit Card statements or simple list)
      const amtObj = amounts[amounts.length - 1];
      txnAmount = amtObj.value;
      amountX = amtObj.x;
      if (amtObj.tag === 'CR') explicitDirection = 'credit';
      if (amtObj.tag === 'DR') explicitDirection = 'debit';
    }

    if (txnAmount <= 0) continue;

    // Infer explicit textual direction cues if still undecided
    if (!explicitDirection) {
      if (
        /\bCR\b|UPI\/CR|BY\s+TRANSFER|NEFT\s*CR|IMPS\s*CR|SALARY|INTEREST\s+PAID|CASHBACK|REFUND|PAYMENT\s+RECEIVED|REVERSAL/i.test(
          combinedText,
        )
      ) {
        explicitDirection = 'credit';
      } else if (
        /\bDR\b|UPI\/DR|TO\s+TRANSFER|ATM\s+WDL|POS\s+TXN|AUTOPAY/i.test(
          combinedText,
        )
      ) {
        explicitDirection = 'debit';
      }
    }

    // Use table column X-coordinate alignment if header columns were found
    if (
      !explicitDirection &&
      amountX !== undefined &&
      columns.debitX !== undefined &&
      columns.creditX !== undefined
    ) {
      const distDebit = Math.abs(amountX - columns.debitX);
      const distCredit = Math.abs(amountX - columns.creditX);
      if (Math.abs(distDebit - distCredit) > 18) {
        explicitDirection = distCredit < distDebit ? 'credit' : 'debit';
      }
    }

    // Clean narration text by stripping secondary dates, ref numbers, and trailing amounts
    const narration = combinedText
      .replace(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b/g, ' ')
      .replace(/(?:Rs\.?|INR|₹)?\s?-?[\d,]+\.\d{2}(?:\s*\(?(?:Cr|Dr)\)?)?/gi, ' ')
      .replace(/\b\d{11,20}\b/g, ' ')
      .replace(/\b(?:DR|CR)\b/gi, ' ')
      .replace(/UPI[-/]|IMPS[-/]|NEFT[-/]|POS[-/]|TO\s+TRANSFER|BY\s+TRANSFER/gi, ' ')
      .replace(/[-/]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 48);

    rawRows.push({
      dateIso: block.dateIso,
      narration: narration || 'Bank Statement Entry',
      rawSnippet: `${block.dateToken} ${combinedText}`.slice(0, 200),
      amount: txnAmount,
      runningBalance,
      explicitDirection,
      amountX,
    });
  }

  // Detect chronological vs reverse-chronological statement order for balance-delta inference
  let isReverseOrder = false;
  if (rawRows.length >= 2) {
    const firstTs = new Date(rawRows[0].dateIso).getTime();
    const lastTs = new Date(rawRows[rawRows.length - 1].dateIso).getTime();
    if (firstTs > lastTs) isReverseOrder = true;
  }

  // Final pass: resolve any remaining debit/credit using running balance math!
  const transactions: ParsedTransaction[] = rawRows.map((row, idx) => {
    let direction: 'debit' | 'credit' = row.explicitDirection || 'debit';

    if (!row.explicitDirection && row.runningBalance !== undefined) {
      const prevBal =
        !isReverseOrder
          ? idx === 0
            ? openingBalance
            : rawRows[idx - 1].runningBalance
          : idx === rawRows.length - 1
            ? openingBalance
            : rawRows[idx + 1].runningBalance;

      if (prevBal !== undefined) {
        const delta = row.runningBalance - prevBal;
        if (Math.abs(delta) > 0.01) {
          direction = delta > 0 ? 'credit' : 'debit';
        }
      }
    }

    const accountType = isCardStatement ? 'credit_card' : 'bank';
    const rail = inferPaymentRail(row.rawSnippet, accountType);
    const category = inferSpendCategory(row.narration, row.rawSnippet, direction);

    return {
      id: `pdf_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      timestampIso: row.dateIso,
      bankName,
      accountMask,
      accountType,
      direction,
      amount: row.amount,
      availableBalance: !isCardStatement ? row.runningBalance : undefined,
      merchant: row.narration,
      category,
      rail,
      source: 'pdf_statement',
      rawSnippet: row.rawSnippet,
      matchedRuleId: 'PDF_STATEMENT_TABLE',
      confidence: 0.95,
    };
  });

  // Determine closing balance from header or chronologically latest transaction
  const latestWithBal = [...transactions]
    .sort(
      (a, b) =>
        new Date(b.timestampIso).getTime() - new Date(a.timestampIso).getTime(),
    )
    .find((t) => t.availableBalance !== undefined);

  const finalClosing = closingBalance ?? latestWithBal?.availableBalance;

  const importRecord: StatementImportRecord = {
    id: `stmt_${Date.now()}`,
    fileName,
    bankName,
    accountMask,
    wasPasswordProtected: meta.wasPasswordProtected,
    unlockedWithHint: meta.unlockedWithHint,
    pageCount: meta.pageCount,
    transactionsImported: transactions.length,
    closingBalance: finalClosing ?? totalAmountDue,
    importedAtIso: new Date().toISOString(),
  };

  return {
    status: 'success',
    bankName,
    accountMask,
    isCardStatement,
    pageCount: meta.pageCount,
    extractedCharCount,
    wasPasswordProtected: meta.wasPasswordProtected,
    unlockedWithHint: meta.unlockedWithHint,
    openingBalance,
    closingBalance: finalClosing,
    totalAmountDue,
    transactions,
    rawPreviewLines: lines.map((l) => l.text).slice(0, 40),
    importRecord,
  };
}

export function extractTransactionsFromStatementText(
  fullText: string,
  fileName: string,
  meta: {
    pageCount: number;
    wasPasswordProtected: boolean;
    unlockedWithHint?: string;
  },
): PdfParseResult {
  const lines: PositionedLine[] = fullText
    .split(/\r?\n/)
    .map((line, idx) => {
      const cleaned = line.replace(/\s+/g, ' ').trim();
      return {
        y: 1000 - idx * 12,
        text: cleaned,
        chunks: cleaned ? [{x: 0, str: cleaned}] : [],
      };
    })
    .filter((l) => l.text.length > 0);

  return extractTransactionsFromPositionedLines(lines, fileName, meta);
}

async function extractPositionedLinesFromPdf(
  doc: pdfjsLib.PDFDocumentProxy,
): Promise<PositionedLine[]> {
  const allLines: PositionedLine[] = [];

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const content = await page.getTextContent();

    // Collect all text chunks with exact PDF coordinates
    const rawItems: Array<{x: number; y: number; str: string}> = [];
    for (const item of content.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      rawItems.push({
        x: item.transform[4],
        y: item.transform[5],
        str: item.str.trim(),
      });
    }

    // Sort top-to-bottom (higher PDF Y first), then cluster items within 3.5pt vertically
    // This avoids boundary splitting bugs from naive Math.round quantization.
    rawItems.sort((a, b) => b.y - a.y || a.x - b.x);

    const rows: Array<{y: number; chunks: PositionedChunk[]}> = [];
    for (const item of rawItems) {
      const lastRow = rows[rows.length - 1];
      if (lastRow && Math.abs(lastRow.y - item.y) <= 3.5) {
        lastRow.chunks.push({x: item.x, str: item.str});
      } else {
        rows.push({y: item.y, chunks: [{x: item.x, str: item.str}]});
      }
    }

    for (const row of rows) {
      row.chunks.sort((a, b) => a.x - b.x);
      const text = row.chunks
        .map((c) => c.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      if (text) {
        allLines.push({y: row.y, text, chunks: row.chunks});
      }
    }
  }

  return allLines;
}

export async function parsePdfStatementFile(
  file: File,
  manualPassword?: string,
  autoProfile?: IndianPasswordProfile,
): Promise<PdfParseResult> {
  const buffer = await file.arrayBuffer();

  const tryOpen = async (pwd?: string) => {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer.slice(0)),
      password: pwd || undefined,
      useSystemFonts: true,
    });
    const doc = await loadingTask.promise;
    return {doc, loadingTask};
  };

  try {
    const {doc, loadingTask} = await tryOpen(manualPassword);
    const lines = await extractPositionedLinesFromPdf(doc);
    const result = extractTransactionsFromPositionedLines(lines, file.name, {
      pageCount: doc.numPages,
      wasPasswordProtected: Boolean(manualPassword),
      unlockedWithHint: manualPassword ? 'Entered password' : undefined,
    });
    await loadingTask.destroy();
    return result;
  } catch (err: unknown) {
    const errorObj = err as {name?: string; code?: number; message?: string};
    const isPasswordError =
      errorObj?.name === 'PasswordException' ||
      errorObj?.code === 1 ||
      errorObj?.code === 2 ||
      /password/i.test(errorObj?.message || '');

    if (!isPasswordError) {
      return {
        status: 'error',
        transactions: [],
        rawPreviewLines: [],
        errorMessage:
          errorObj?.message ||
          'Could not read this PDF. Check that the file is a valid bank statement PDF.',
      };
    }

    if (autoProfile) {
      const candidates = generateIndianBankPasswordCandidates(autoProfile);
      for (const candidate of candidates) {
        try {
          const {doc, loadingTask} = await tryOpen(candidate.value);
          const lines = await extractPositionedLinesFromPdf(doc);
          const result = extractTransactionsFromPositionedLines(
            lines,
            file.name,
            {
              pageCount: doc.numPages,
              wasPasswordProtected: true,
              unlockedWithHint: candidate.label,
            },
          );
          await loadingTask.destroy();
          return result;
        } catch {
          // Try next Indian bank password pattern
        }
      }
    }

    return {
      status: manualPassword ? 'wrong_password' : 'password_required',
      transactions: [],
      rawPreviewLines: [],
      wasPasswordProtected: true,
      errorMessage: manualPassword
        ? 'That password did not unlock the PDF. Double-check your bank statement password or fill in the helper fields below.'
        : 'This PDF is password-protected. Enter the password below to read your transactions.',
    };
  }
}
