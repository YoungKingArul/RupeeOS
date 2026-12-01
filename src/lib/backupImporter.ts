import {IngestionSource, ParsedTransaction} from '../types/finance';
import {
  detectBankName,
  extractIndianBankMessage,
  inferPaymentRail,
  inferSpendCategory,
  normalizeAccountMask,
} from './indianBankParser';
import {parseFlexibleIndianDate} from './pdfStatementParser';
import {parseIndianNumber} from './formatters';

export interface BackupImportResult {
  fileName: string;
  formatDetected:
    | 'Android SMS Backup (XML)'
    | 'WhatsApp Chat Export (TXT)'
    | 'Bank Statement / SMS CSV'
    | 'JSON Message Backup'
    | 'Text Message Dump';
  totalMessagesScanned: number;
  otpOrSpamSkipped: number;
  transactions: ParsedTransaction[];
  detectedBanks: string[];
  errorMessage?: string;
}

const OTP_OR_SPAM_REGEX =
  /\b(?:otp|one[\s-]*time[\s-]*password|verification\s*code|do\s+not\s+share|pre-approved\s+loan|apply\s+now|offer\s+valid|win\s+cashback|kyc\s+update|missed\s+call|recharge\s+now|click\s+here)\b/i;

function isLikelyOtpOrPromo(text: string): boolean {
  if (OTP_OR_SPAM_REGEX.test(text)) {
    // Allow if it clearly states debited/credited/spent alongside a balance
    if (!/\b(?:debited|credited|spent|paid)\b/i.test(text)) {
      return true;
    }
  }
  return false;
}

function parseTimestampSafe(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d{12,14}$/.test(trimmed)) {
    const dt = new Date(Number(trimmed));
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  }
  if (/^\d{10}$/.test(trimmed)) {
    const dt = new Date(Number(trimmed) * 1000);
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  }
  const indianParsed = parseFlexibleIndianDate(trimmed);
  if (indianParsed) return indianParsed;
  const nativeParsed = Date.parse(trimmed);
  return Number.isNaN(nativeParsed) ? null : new Date(nativeParsed).toISOString();
}

function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }
  return rows;
}

function parseBankStatementCsv(
  rows: string[][],
  fileName: string,
): ParsedTransaction[] {
  // Find header row containing date + narration/description + debit/withdrawal or amount
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const joined = rows[i].join(' ').toLowerCase();
    if (
      joined.includes('date') &&
      (joined.includes('narration') ||
        joined.includes('description') ||
        joined.includes('particulars') ||
        joined.includes('remarks')) &&
      (joined.includes('debit') ||
        joined.includes('withdrawal') ||
        joined.includes('amount') ||
        joined.includes('credit'))
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) return [];

  const header = rows[headerIdx].map((h) => h.toLowerCase());
  const dateCol = header.findIndex((h) => h.includes('date'));
  const descCol = header.findIndex(
    (h) =>
      h.includes('narration') ||
      h.includes('description') ||
      h.includes('particulars') ||
      h.includes('remarks'),
  );
  const debitCol = header.findIndex(
    (h) => h.includes('debit') || h.includes('withdrawal') || h === 'dr',
  );
  const creditCol = header.findIndex(
    (h) => h.includes('credit') || h.includes('deposit') || h === 'cr',
  );
  const amountCol = header.findIndex((h) => h.includes('amount'));
  const balCol = header.findIndex(
    (h) => h.includes('balance') || h.includes('closing'),
  );

  const preamble = rows
    .slice(0, headerIdx)
    .map((r) => r.join(' '))
    .join(' ');
  const bankName = detectBankName(`${fileName} ${preamble}`, 'Indian Bank');
  const acctMatch = /(?:account|a\/c|card)[^\d]*([Xx*\d]{4,16})/i.exec(preamble);
  const accountMask = normalizeAccountMask(acctMatch?.[1] || '0000');

  const txns: ParsedTransaction[] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const dateIso = parseTimestampSafe(r[dateCol]);
    if (!dateIso) continue;

    const desc = (r[descCol] || 'Bank Transaction').trim();
    const debitVal = debitCol >= 0 ? parseIndianNumber(r[debitCol] || '') : 0;
    const creditVal =
      creditCol >= 0 ? parseIndianNumber(r[creditCol] || '') : 0;
    const singleAmt =
      amountCol >= 0 ? parseIndianNumber(r[amountCol] || '') : 0;
    const balVal =
      balCol >= 0 && r[balCol] ? parseIndianNumber(r[balCol]) : undefined;

    let amount = 0;
    let direction: 'debit' | 'credit' = 'debit';

    if (debitVal > 0) {
      amount = debitVal;
      direction = 'debit';
    } else if (creditVal > 0) {
      amount = creditVal;
      direction = 'credit';
    } else if (singleAmt !== 0) {
      amount = Math.abs(singleAmt);
      direction = singleAmt < 0 ? 'debit' : 'credit';
    }

    if (amount <= 0) continue;

    const merchant = desc
      .replace(/UPI\/|IMPS\/|NEFT\//gi, '')
      .replace(/\b\d{10,18}\b/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 46);

    txns.push({
      id: `csv_${Date.now()}_${i}`,
      timestampIso: dateIso,
      bankName,
      accountMask,
      accountType: 'bank',
      direction,
      amount,
      availableBalance: balVal,
      merchant: merchant || 'Bank Entry',
      category: inferSpendCategory(merchant, desc, direction),
      rail: inferPaymentRail(desc, 'bank'),
      source: 'pdf_statement',
      rawSnippet: desc.slice(0, 200),
      matchedRuleId: 'BANK_CSV_ROW',
      confidence: 0.96,
    });
  }

  return txns;
}

export async function importBackupFile(file: File): Promise<BackupImportResult> {
  const text = await file.text();
  const lowerName = file.name.toLowerCase();
  const trimmed = text.trim();

  if (!trimmed) {
    return {
      fileName: file.name,
      formatDetected: 'Text Message Dump',
      totalMessagesScanned: 0,
      otpOrSpamSkipped: 0,
      transactions: [],
      detectedBanks: [],
      errorMessage: 'This file is empty.',
    };
  }

  const messages: Array<{
    body: string;
    sender?: string;
    timestampIso?: string;
    channel: IngestionSource;
  }> = [];

  let formatDetected: BackupImportResult['formatDetected'] =
    'Text Message Dump';

  // 1. Android SMS Backup & Restore XML (<smses><sms ... /></smses>)
  if (lowerName.endsWith('.xml') || trimmed.startsWith('<?xml') || trimmed.startsWith('<smses')) {
    formatDetected = 'Android SMS Backup (XML)';
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(text, 'application/xml');
    const parseErr = xmlDoc.querySelector('parsererror');
    if (parseErr) {
      return {
        fileName: file.name,
        formatDetected,
        totalMessagesScanned: 0,
        otpOrSpamSkipped: 0,
        transactions: [],
        detectedBanks: [],
        errorMessage: 'Could not read XML structure. Make sure this is an Android SMS Backup & Restore .xml file.',
      };
    }

    const smsNodes = Array.from(xmlDoc.querySelectorAll('sms'));
    for (const node of smsNodes) {
      const type = node.getAttribute('type');
      // type="2" means Sent SMS by the user; skip sent messages
      if (type === '2') continue;
      const body = node.getAttribute('body') || '';
      const address = node.getAttribute('address') || '';
      const dateAttr = node.getAttribute('date') || node.getAttribute('readable_date');
      const timestampIso = parseTimestampSafe(dateAttr) || undefined;
      if (body.trim()) {
        messages.push({
          body: `${address ? `[${address}] ` : ''}${body}`,
          sender: address,
          timestampIso,
          channel: 'sms',
        });
      }
    }
  }
  // 2. JSON SMS / Notification Backup
  else if (lowerName.endsWith('.json') || trimmed.startsWith('[') || trimmed.startsWith('{')) {
    formatDetected = 'JSON Message Backup';
    try {
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed)
        ? parsed
        : parsed.messages || parsed.sms || parsed.smses || parsed.notifications || [];
      for (const item of list) {
        const body = String(item.body || item.message || item.text || item.content || '');
        const sender = String(item.address || item.sender || item.from || item.title || '');
        const ts = parseTimestampSafe(
          String(item.date || item.timestamp || item.time || ''),
        );
        if (body.trim()) {
          messages.push({
            body: `${sender ? `${sender}: ` : ''}${body}`,
            sender,
            timestampIso: ts || undefined,
            channel: /whatsapp/i.test(sender)
              ? 'whatsapp'
              : /gpay|google\s*pay/i.test(sender)
                ? 'gpay'
                : 'sms',
          });
        }
      }
    } catch {
      return {
        fileName: file.name,
        formatDetected,
        totalMessagesScanned: 0,
        otpOrSpamSkipped: 0,
        transactions: [],
        detectedBanks: [],
        errorMessage: 'Invalid JSON file format.',
      };
    }
  }
  // 3. CSV (Either Indian Bank Statement CSV OR SMS Backup CSV)
  else if (lowerName.endsWith('.csv')) {
    formatDetected = 'Bank Statement / SMS CSV';
    const rows = parseCsvRows(text);
    const statementTxns = parseBankStatementCsv(rows, file.name);
    if (statementTxns.length > 0) {
      const banks = Array.from(new Set(statementTxns.map((t) => t.bankName)));
      return {
        fileName: file.name,
        formatDetected,
        totalMessagesScanned: rows.length,
        otpOrSpamSkipped: 0,
        transactions: statementTxns,
        detectedBanks: banks,
      };
    }

    // Otherwise treat as SMS CSV export
    if (rows.length >= 2) {
      const header = rows[0].map((c) => c.toLowerCase());
      const bodyIdx = header.findIndex((h) =>
        /body|message|text|content|sms/.test(h),
      );
      const dateIdx = header.findIndex((h) => /date|time|timestamp/.test(h));
      const senderIdx = header.findIndex((h) => /address|sender|from/.test(h));

      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        const body = bodyIdx >= 0 ? r[bodyIdx] : r.join(' ');
        const sender = senderIdx >= 0 ? r[senderIdx] : '';
        const ts = dateIdx >= 0 ? parseTimestampSafe(r[dateIdx]) : null;
        if (body?.trim()) {
          messages.push({
            body: `${sender ? `${sender}: ` : ''}${body}`,
            sender,
            timestampIso: ts || undefined,
            channel: 'sms',
          });
        }
      }
    }
  }
  // 4. WhatsApp Exported Chat (.txt) or Multi-Line SMS Text Dump
  else {
    // WhatsApp export formats:
    // 29/11/2026, 4:05 pm - HDFC Bank: Rs.648.00 debited...
    // [29/11/26, 16:05:12] Kotak Bank: ...
    const waLineRegex =
      /^\[?(\d{1,2}[/-]\d{1,2}[/-]\d{2,4}),?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]m)?)\]?\s*(?:-|\s)\s*([^:]+):\s*(.*)$/i;

    const rawLines = text.split(/\r?\n/);
    let waMatches = 0;
    const groupedWa: Array<{
      dateStr: string;
      sender: string;
      body: string;
    }> = [];

    for (const line of rawLines) {
      const m = waLineRegex.exec(line.trim());
      if (m) {
        waMatches++;
        groupedWa.push({
          dateStr: m[1],
          sender: m[3].trim(),
          body: m[4].trim(),
        });
      } else if (groupedWa.length > 0 && line.trim()) {
        groupedWa[groupedWa.length - 1].body += ` ${line.trim()}`;
      }
    }

    if (waMatches > 0) {
      formatDetected = 'WhatsApp Chat Export (TXT)';
      for (const item of groupedWa) {
        messages.push({
          body: `${item.sender}: ${item.body}`,
          sender: item.sender,
          timestampIso: parseTimestampSafe(item.dateStr) || undefined,
          channel: 'whatsapp',
        });
      }
    } else {
      formatDetected = 'Text Message Dump';
      for (const line of rawLines) {
        if (line.trim().length > 10) {
          messages.push({
            body: line.trim(),
            channel: 'sms',
          });
        }
      }
    }
  }

  let otpOrSpamSkipped = 0;
  const transactions: ParsedTransaction[] = [];

  for (const msg of messages) {
    if (isLikelyOtpOrPromo(msg.body)) {
      otpOrSpamSkipped++;
      continue;
    }

    const extracted = extractIndianBankMessage(msg.body, msg.channel);
    if (extracted.success && extracted.transaction) {
      if (msg.timestampIso) {
        extracted.transaction.timestampIso = msg.timestampIso;
      }
      transactions.push(extracted.transaction);
    }
  }

  const detectedBanks = Array.from(
    new Set(transactions.map((t) => t.bankName)),
  );

  return {
    fileName: file.name,
    formatDetected,
    totalMessagesScanned: messages.length,
    otpOrSpamSkipped,
    transactions,
    detectedBanks,
  };
}

export function generateSampleSmsBackupXml(): string {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  return `<?xml version='1.0' encoding='UTF-8' standalone='yes' ?>
<smses count="8">
  <sms address="AD-HDFCBK" date="${now - 12 * day}" type="1" body="Your OTP for HDFC Bank NetBanking login is 849201. Do not share with anyone." />
  <sms address="VM-SBIINB" date="${now - 10 * day}" type="1" body="Dear SBI User, your A/c XXXXXX2107 credited by Rs.1,85,000.00 on 20Nov26 by NEFT ACME TECH INDIA SAL. Avl Bal Rs.3,42,890.00 Ref No 633210948120" />
  <sms address="AD-HDFCBK" date="${now - 7 * day}" type="1" body="Rs.25,000.00 debited from HDFC Bank A/c XX4821 to VPA zerodha.autopay@hdfcbank on 23-11-26. Ref No 433100192837. Avl Bal: Rs.4,84,242.40" />
  <sms address="VK-ICICIB" date="${now - 5 * day}" type="1" body="INR 3,499.00 spent using ICICI Bank Card XX4009 on 25-Nov-26 at AMAZON PAY INDIA. Avl Limit: INR 2,35,179.50." />
  <sms address="JD-KOTAKB" date="${now - 3 * day}" type="1" body="Transaction Alert: INR 1,285.00 debited from Kotak Bank A/c ending XX6632 at ZEPTO MARKETPLACE. Avl Bal: INR 1,46,210.50." />
  <sms address="AD-HDFCBK" date="${now - 2 * day}" type="1" body="Rs.648.00 debited from HDFC Bank A/c XX4821 to VPA swiggy@axisbank on 28-11-26. Ref No 433419820112. Avl Bal: Rs.4,83,594.40" />
  <sms address="AD-HDFCBK" date="${now - 1 * day}" type="1" body="Rs.684.00 debited from HDFC Bank A/c XX4821 to VPA bluetokai@okhdfcbank on 29-11-26. Ref No 433519820144. Avl Bal: Rs.4,82,910.40" />
  <sms address="AX-AXISBK" date="${now - 1 * day}" type="1" body="Axis Bank Credit Card ending XX3192 Statement generated. Total Amt Due: Rs.18,420.00, Min Due: Rs.921.00. Pay by 14-Dec-26." />
</smses>`;
}
