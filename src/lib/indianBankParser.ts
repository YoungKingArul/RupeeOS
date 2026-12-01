import {
  AccountType,
  IngestionSource,
  ParsedTransaction,
  PaymentRail,
  RegexExtractionResult,
  RegexRuleSpec,
  SpendCategory,
  TransactionDirection,
} from '../types/finance';
import {parseIndianNumber} from './formatters';

interface InternalRegexRule extends RegexRuleSpec {
  regex: RegExp;
  inferDirection?: TransactionDirection;
  inferAccountType?: AccountType;
  inferRail?: PaymentRail;
  inferBank?: string;
}

export const INDIAN_BANK_REGEX_RULES: RegexRuleSpec[] = [
  {
    id: 'HDFC_UPI_DEBIT',
    name: 'HDFC Bank UPI / Account Debit',
    bankScope: 'HDFC Bank',
    channel: 'sms',
    patternSource:
      '(?:Rs\\.?|INR|₹)\\s?(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s+(?:has been\\s+)?(?:debited|sent)\\s+from\\s+(?:HDFC\\s+Bank\\s+)?(?:A\\/c|Account)\\s*(?:no\\.?\\s*)?(?<account>[X*\\d]{4,10})(?:\\s+(?:to\\s+VPA|to|via\\s+UPI)\\s+(?<merchant>[^.\\n]+?))?(?:\\.|\\s+on\\s|\\s+Ref|\\s+Avl|$)',
    description:
      'Matches HDFC Bank SMS & WhatsApp alerts for UPI, IMPS, and savings debits with optional VPA & balance extraction.',
    sampleMatch:
      'Rs.648.00 debited from HDFC Bank A/c XX4821 to VPA swiggy@axisbank on 29-11-26. Ref No 433419820112. Avl Bal: Rs.4,82,910.40',
  },
  {
    id: 'ICICI_CARD_SPEND',
    name: 'ICICI / HDFC / Axis Credit Card Spend',
    bankScope: 'HDFC, ICICI, Axis, SBI Card',
    channel: 'sms',
    patternSource:
      '(?:INR|Rs\\.?|₹)\\s?(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s+(?:spent|debited)\\s+(?:using|on)\\s+(?<bank>HDFC\\s+Bank|ICICI\\s+Bank|Axis\\s+Bank|SBI|Kotak)?\\s*(?:Credit\\s+)?Card\\s*(?:no\\.?\\s*)?(?<account>[Xx*\\d]{4,8})\\s+(?:at|on\\s+[\\d-A-Za-z]+\\s+at)\\s+(?<merchant>[A-Za-z0-9 &*._-]+?)(?:\\.|\\s+Avl|\\s+Limit|$)',
    description:
      'Extracts Indian credit card swipe and online spends, masked card digits, merchant name, and available credit limit.',
    sampleMatch:
      'INR 3,499.00 spent using ICICI Bank Card XX4009 on 28-Nov-26 at AMAZON PAY INDIA. Avl Limit: INR 2,14,501.00.',
  },
  {
    id: 'SBI_DEBIT_CREDIT',
    name: 'SBI YONO / Account Debit & Salary Credit',
    bankScope: 'State Bank of India (SBI)',
    channel: 'sms',
    patternSource:
      '(?:Dear\\s+SBI\\s+User,?|Your\\s+)?A\\/c\\s*(?<account>[Xx*\\d]{4,12})\\s*(?:is\\s+|has\\s+been\\s+)?(?<action>debited|credited)\\s+(?:by|with)\\s+(?:Rs\\.?|INR|₹)?\\s?(?<amount>[\\d,]+(?:\\.\\d{1,2})?)(?:.*?(?:trf\\s+to|by|from|Info[:\\s]+)\\s*(?<merchant>[A-Za-z0-9@._\\-\\/ ]+?))?(?:\\s+Ref|\\s+Avl|\\s+Bal|\\.|$)',
    description:
      'Matches SBI core banking SMS alerts including NEFT/IMPS salary credits, UPI transfers, and YONO debits.',
    sampleMatch:
      'Dear SBI User, your A/c XXXXXX2107 credited by Rs.1,85,000.00 on 28Nov26 by NEFT ACME TECH INDIA SAL. Avl Bal Rs.3,42,890.00 Ref No 633210948120',
  },
  {
    id: 'GPAY_WHATSAPP_UPI',
    name: 'Google Pay (GPay) & WhatsApp UPI Notification',
    bankScope: 'NPCI / Google Pay / WhatsApp',
    channel: 'gpay',
    patternSource:
      '(?:You\\s+)?(?<action>paid|sent|received)\\s+(?:₹|Rs\\.?|INR)\\s?(?<amount>[\\d,]+(?:\\.\\d{1,2})?)\\s+(?:to|from)\\s+(?<merchant>[A-Za-z0-9 &._@-]+?)(?:\\s+(?:via|using|from|in)\\s+(?<bank>[A-Za-z ]+?Bank|HDFC|ICICI|SBI|Axis|Kotak)(?:\\s*(?<account>[Xx*\\d]{4,8}))?)?(?:\\.|$|\\s+UPI)',
    description:
      'Captures Android NotificationListenerService alerts from Google Pay (com.google.android.apps.nbu.paisa.user) and WhatsApp banking channels.',
    sampleMatch:
      'You paid ₹420.00 to Blue Tokai Coffee via HDFC Bank XX4821. UPI Ref 433491820411',
  },
  {
    id: 'WHATSAPP_BANK_ALERT',
    name: 'WhatsApp Verified Bank Bot Alert',
    bankScope: 'HDFC, ICICI, Kotak, Axis WhatsApp',
    channel: 'whatsapp',
    patternSource:
      '(?:Alert|Update|Transaction|Spent|Debited|Credited)[:\\s]+(?:Rs\\.?|INR|₹)\\s?(?<amount>[\\d,]+(?:\\.\\d{1,2})?).*?(?<action>debited|credited|spent|paid).*?(?:A\\/c|Account|Card)\\s*(?:ending\\s+)?(?<account>[Xx*\\d]{4,8})(?:.*?(?:at|to|from)\\s+(?<merchant>[A-Za-z0-9 &._@-]+?))?(?:\\.|\\n|Avl|Bal|$)',
    description:
      'Parses rich WhatsApp banking notifications sent by official Indian bank verified business accounts.',
    sampleMatch:
      'Transaction Alert: INR 1,285.00 debited from Kotak Bank A/c ending XX6632 at ZEPTO MARKETPLACE. Avl Bal: INR 1,46,210.50.',
  },
  {
    id: 'CARD_BILL_DUE',
    name: 'Credit Card Statement & Bill Due Alert',
    bankScope: 'All Indian Card Issuers',
    channel: 'all',
    patternSource:
      '(?<bank>HDFC\\s+Bank|ICICI\\s+Bank|Axis\\s+Bank|SBI\\s+Card|Kotak|IDFC\\s+First)?\\s*(?:Credit\\s+)?Card\\s*(?:no\\.?\\s*|ending\\s+)?(?<account>[Xx*\\d]{4,8}).*?(?:Total\\s+(?:Amt\\s+)?Due|Statement\\s+for).*?(?:Rs\\.?|INR|₹)\\s?(?<amount>[\\d,]+(?:\\.\\d{1,2})?)',
    description:
      'Extracts monthly credit card statement total due and due dates from SMS, WhatsApp, and email alerts.',
    sampleMatch:
      'Axis Bank Credit Card ending XX3192 Statement generated. Total Amt Due: Rs.18,420.00, Min Due: Rs.921.00. Pay by 12-Dec-26.',
  },
  {
    id: 'GENERIC_INDIAN_BANK_TXN',
    name: 'Universal NPCI / Indian Bank Fallback',
    bankScope: 'All RBI Scheduled Banks',
    channel: 'all',
    patternSource:
      '(?<action>debited|credited|spent|paid|withdrawn|received).*?(?:Rs\\.?|INR|₹)\\s?(?<amount>[\\d,]+(?:\\.\\d{1,2})?)|(?:Rs\\.?|INR|₹)\\s?(?<amountAlt>[\\d,]+(?:\\.\\d{1,2})?).*?(?<actionAlt>debited|credited|spent|paid|withdrawn|received)',
    description:
      'Fallback multi-bank regex extractor catching any Indian bank debit/credit SMS with amount, mask, balance, and UTR parsing.',
    sampleMatch:
      'Your Kotak Bank A/c XX6632 is debited for INR 5,000.00 on 26-11-26 towards UPI/ZERODHA BROKING. Avl Bal INR 1,47,495.50',
  },
];

const INTERNAL_RULES: InternalRegexRule[] = INDIAN_BANK_REGEX_RULES.map(
  (spec) => ({
    ...spec,
    regex: new RegExp(spec.patternSource, 'i'),
  }),
);

const BALANCE_REGEX =
  /(?:Avl\.?\s*Bal|Avail(?:able)?\s*Bal(?:ance)?|Clear\s*Bal|Bal(?:ance)?)\s*[:=-]?\s*(?:Rs\.?|INR|₹)?\s?([\d,]+(?:\.\d{1,2})?)/i;

const LIMIT_REGEX =
  /(?:Avl\.?\s*Lmt|Avail(?:able)?\s*(?:Credit\s*)?Limit)\s*[:=-]?\s*(?:Rs\.?|INR|₹)?\s?([\d,]+(?:\.\d{1,2})?)/i;

const ACCOUNT_MASK_REGEX =
  /(?:A\/c|Acct|Account|Card)\s*(?:no\.?\s*|ending\s*(?:with\s*)?|#)?([Xx*]{1,8}\d{3,4}|\d{4})/i;

const UTR_REGEX =
  /(?:UTR|RRN|Ref(?:\s*No\.?)?|UPI\s*Ref(?:\s*No\.?)?|Txn\s*ID)\s*[:#-]?\s*([A-Z0-9]{8,22})/i;

const VPA_REGEX = /\b([a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,})\b/;

const BANK_DETECTION_MAP: Array<{pattern: RegExp; name: string}> = [
  {pattern: /HDFC/i, name: 'HDFC Bank'},
  {pattern: /ICICI/i, name: 'ICICI Bank'},
  {pattern: /\bSBI\b|STATE\s+BANK/i, name: 'SBI'},
  {pattern: /AXIS/i, name: 'Axis Bank'},
  {pattern: /KOTAK/i, name: 'Kotak Mahindra'},
  {pattern: /IDFC/i, name: 'IDFC First Bank'},
  {pattern: /INDUSIND/i, name: 'IndusInd Bank'},
  {pattern: /YES\s*BANK/i, name: 'Yes Bank'},
  {pattern: /CANARA/i, name: 'Canara Bank'},
  {pattern: /AMEX|AMERICAN\s+EXPRESS/i, name: 'American Express'},
];

export function detectBankName(text: string, fallback = 'HDFC Bank'): string {
  for (const entry of BANK_DETECTION_MAP) {
    if (entry.pattern.test(text)) return entry.name;
  }
  return fallback;
}

export function normalizeAccountMask(rawMask?: string): string {
  if (!rawMask) return 'XX4821';
  const digits = rawMask.replace(/[^0-9]/g, '');
  const last4 = digits.slice(-4);
  return last4 ? `XX${last4}` : rawMask.toUpperCase();
}

export function inferPaymentRail(text: string, accountType: AccountType): PaymentRail {
  if (/\bUPI\b|VPA|GPAY|GOOGLE\s*PAY|PHONEPE|PAYTM|@ok|@ybl|@ibl|@axis/i.test(text)) {
    return 'UPI';
  }
  if (/AUTOPAY|MANDATE|SI\s*DEBIT|NACH|ECS/i.test(text)) return 'AUTOPAY';
  if (/\bIMPS\b/i.test(text)) return 'IMPS';
  if (/\bNEFT\b/i.test(text)) return 'NEFT';
  if (/\bRTGS\b/i.test(text)) return 'RTGS';
  if (/\bATM\b|CASH\s+WDL/i.test(text)) return 'ATM';
  if (accountType === 'credit_card' || /\bCARD\b|POS|ECOM/i.test(text)) return 'CARD';
  return 'NETBANKING';
}

export function inferSpendCategory(
  merchant: string,
  rawText: string,
  direction: TransactionDirection,
): SpendCategory {
  if (direction === 'credit') {
    if (/SAL|SALARY|PAYROLL|ACME\s+TECH|INFOSYS|TCS|GOOGLE|MICROSOFT/i.test(rawText)) {
      return 'Salary & Income';
    }
    return 'Transfers';
  }

  const combined = `${merchant} ${rawText}`.toLowerCase();
  if (
    /swiggy|zomato|starbucks|blue\s*tokai|third\s*wave|cafe|restaurant|mcdonald|domino|eatclub|dining/.test(
      combined,
    )
  ) {
    return 'Food & Dining';
  }
  if (/blinkit|zepto|instamart|bigbasket|dmart|bbnow|fresh|supermarket|grocery/.test(combined)) {
    return 'Groceries';
  }
  if (/uber|ola|rapido|fastag|indianoil|hpcl|bpcl|shell|metro|irctc|indigo|fuel|petrol/.test(combined)) {
    return 'Transport & Fuel';
  }
  if (/zerodha|groww|kuvera|coin|mfutility|cdsl|nsdl|sip|mutual\s*fund|nps|ppf/.test(combined)) {
    return 'Investments & SIP';
  }
  if (/bescom|airtel|jio|act\s*fibernet|tata\s*power|electricity|broadband|gas|recharge|bill|cred/.test(combined)) {
    return 'Bills & Utilities';
  }
  if (/amazon|flipkart|myntra|nykaa|apple|croma|decathlon|ikea|zara|uniqlo/.test(combined)) {
    return 'Shopping';
  }
  if (/netflix|spotify|bookmyshow|pvr|hotstar|prime\s*video|youtube/.test(combined)) {
    return 'Entertainment';
  }
  if (/apollo|1mg|pharmeasy|practo|cult\.fit|hospital|pharmacy/.test(combined)) {
    return 'Health & Wellness';
  }
  return 'Transfers';
}

function cleanMerchant(raw?: string, vpa?: string, rawText?: string): string {
  if (raw) {
    const cleaned = raw
      .replace(/^(?:to|at|from|by|towards|via)\s+/i, '')
      .replace(/\s+(?:on|via|ref|utr|avl|bal|using).*$/i, '')
      .replace(/[^\w\s&@.-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (cleaned.length >= 2) {
      return cleaned.slice(0, 42);
    }
  }
  if (vpa) {
    const handle = vpa.split('@')[0].replace(/[._-]+/g, ' ');
    return handle
      .split(' ')
      .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
      .join(' ');
  }
  if (rawText && /NEFT|SALARY/i.test(rawText)) return 'NEFT Salary Credit';
  if (rawText && /ATM/i.test(rawText)) return 'ATM Cash Withdrawal';
  return 'Indian Bank Transaction';
}

export function extractIndianBankMessage(
  rawText: string,
  channelOverride?: IngestionSource,
): RegexExtractionResult {
  const startedAt = performance.now();
  const normalized = rawText.replace(/\s+/g, ' ').trim();

  if (!normalized) {
    return {
      success: false,
      extractedGroups: {},
      parseDurationMs: performance.now() - startedAt,
      error: 'Input message is empty.',
    };
  }

  for (const rule of INTERNAL_RULES) {
    const match = rule.regex.exec(normalized);
    if (!match) continue;

    const groups = (match.groups || {}) as Record<string, string | undefined>;
    const rawAmount = groups.amount || groups.amountAlt;
    const amount = rawAmount ? parseIndianNumber(rawAmount) : 0;

    if (!amount || amount <= 0) continue;

    const actionRaw = (groups.action || groups.actionAlt || '').toLowerCase();
    let direction: TransactionDirection = 'debit';
    if (rule.id === 'CARD_BILL_DUE') {
      direction = 'bill_due';
    } else if (/credit|received|refund|deposited/.test(actionRaw)) {
      direction = 'credit';
    }

    const isCard =
      rule.id === 'ICICI_CARD_SPEND' ||
      rule.id === 'CARD_BILL_DUE' ||
      /credit\s*card|card\s*(?:no\.?|ending|xx|x\d)/i.test(normalized);

    const accountType: AccountType = isCard ? 'credit_card' : 'bank';

    const accountMaskMatch = groups.account || ACCOUNT_MASK_REGEX.exec(normalized)?.[1];
    const accountMask = normalizeAccountMask(accountMaskMatch);
    const bankName = detectBankName(groups.bank || normalized);

    const balanceMatch = BALANCE_REGEX.exec(normalized);
    const availableBalance = balanceMatch ? parseIndianNumber(balanceMatch[1]) : undefined;

    const limitMatch = LIMIT_REGEX.exec(normalized);
    const availableCreditLimit = limitMatch ? parseIndianNumber(limitMatch[1]) : undefined;

    const utrMatch = UTR_REGEX.exec(normalized);
    const vpaMatch = VPA_REGEX.exec(normalized);
    const merchant = cleanMerchant(groups.merchant, vpaMatch?.[1], normalized);
    const rail = inferPaymentRail(normalized, accountType);
    const category = inferSpendCategory(merchant, normalized, direction);

    let source: IngestionSource = channelOverride || 'sms';
    if (!channelOverride) {
      if (rule.id === 'GPAY_WHATSAPP_UPI' || /google\s*pay|gpay|you\s+paid\s+₹/i.test(normalized)) {
        source = 'gpay';
      } else if (rule.id === 'WHATSAPP_BANK_ALERT' || /whatsapp/i.test(normalized)) {
        source = 'whatsapp';
      }
    }

    const confidence =
      rule.id === 'GENERIC_INDIAN_BANK_TXN'
        ? 0.84
        : availableBalance !== undefined || utrMatch
          ? 0.98
          : 0.93;

    const transaction: ParsedTransaction = {
      id: `txn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      timestampIso: new Date().toISOString(),
      bankName,
      accountMask,
      accountType,
      direction,
      amount,
      availableBalance,
      availableCreditLimit,
      merchant,
      category,
      rail,
      source,
      utrOrRef: utrMatch?.[1],
      upiVpa: vpaMatch?.[1],
      rawSnippet: normalized.slice(0, 220),
      matchedRuleId: rule.id,
      confidence,
    };

    return {
      success: true,
      transaction,
      matchedRule: {
        id: rule.id,
        name: rule.name,
        bankScope: rule.bankScope,
        channel: rule.channel,
        patternSource: rule.patternSource,
        description: rule.description,
        sampleMatch: rule.sampleMatch,
      },
      extractedGroups: {
        bankName,
        accountMask,
        direction,
        amount: `₹${amount.toLocaleString('en-IN')}`,
        merchant,
        rail,
        availableBalance:
          availableBalance !== undefined
            ? `₹${availableBalance.toLocaleString('en-IN')}`
            : undefined,
        availableCreditLimit:
          availableCreditLimit !== undefined
            ? `₹${availableCreditLimit.toLocaleString('en-IN')}`
            : undefined,
        utrOrRef: utrMatch?.[1],
        upiVpa: vpaMatch?.[1],
      },
      parseDurationMs: Number((performance.now() - startedAt).toFixed(2)),
    };
  }

  return {
    success: false,
    extractedGroups: {},
    parseDurationMs: Number((performance.now() - startedAt).toFixed(2)),
    error:
      'No Indian bank financial transaction pattern matched this text. Ensure an amount (Rs./INR/₹) and debit/credit verb are present.',
  };
}

export interface SampleAlertItem {
  id: string;
  label: string;
  sender: string;
  channel: IngestionSource;
  text: string;
}

export const SAMPLE_INDIAN_ALERTS: SampleAlertItem[] = [
  {
    id: 'sample_hdfc_upi',
    label: 'HDFC UPI Debit (Swiggy)',
    sender: 'AD-HDFCBK',
    channel: 'sms',
    text: 'Rs.684.00 debited from HDFC Bank A/c XX4821 to VPA swiggy@axisbank on 30-11-26. Ref No 433519820144. Avl Bal: Rs.4,82,226.40',
  },
  {
    id: 'sample_icici_cc',
    label: 'ICICI Amazon Pay Card',
    sender: 'VK-ICICIB',
    channel: 'sms',
    text: 'INR 4,299.00 spent using ICICI Bank Card XX4009 on 30-Nov-26 at AMAZON PAY INDIA. Avl Limit: INR 2,10,202.00.',
  },
  {
    id: 'sample_gpay_coffee',
    label: 'GPay Notification (Coffee)',
    sender: 'Google Pay · NPCI',
    channel: 'gpay',
    text: 'You paid ₹385.00 to Blue Tokai Coffee via HDFC Bank XX4821. UPI Ref 433591820499',
  },
  {
    id: 'sample_whatsapp_kotak',
    label: 'Kotak WhatsApp (Zepto)',
    sender: 'WhatsApp · Kotak Bank',
    channel: 'whatsapp',
    text: 'Transaction Alert: INR 1,340.00 debited from Kotak Bank A/c ending XX6632 at ZEPTO MARKETPLACE. Avl Bal: INR 1,44,870.50.',
  },
  {
    id: 'sample_sbi_salary',
    label: 'SBI NEFT Salary Credit',
    sender: 'VM-SBIINB',
    channel: 'sms',
    text: 'Dear SBI User, your A/c XXXXXX2107 credited by Rs.1,92,500.00 on 30Nov26 by NEFT ACME TECH INDIA SAL. Avl Bal Rs.5,35,390.00 Ref No 633510948120',
  },
  {
    id: 'sample_hdfc_sip',
    label: 'NPCI AutoPay SIP (Zerodha)',
    sender: 'AD-HDFCBK',
    channel: 'sms',
    text: 'Rs.15,000.00 debited from HDFC Bank A/c XX4821 to VPA zerodha.autopay@hdfcbank on 30-11-26. Ref No 433500192837. Avl Bal: Rs.4,67,226.40',
  },
  {
    id: 'sample_axis_bill',
    label: 'Axis Card Statement Due',
    sender: 'AX-AXISBK',
    channel: 'sms',
    text: 'Axis Bank Credit Card ending XX3192 Statement generated. Total Amt Due: Rs.19,840.00, Min Due: Rs.992.00. Pay by 14-Dec-26.',
  },
];
