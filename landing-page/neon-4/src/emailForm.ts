import type { Finish, OrderPlan, PairFinish } from './state';

export interface EmailValidationResult {
  valid: boolean;
  normalized: string;
  message: string;
}

const COMMON_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gamil.com': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'yaho.com': 'yahoo.com',
  'icloud.con': 'icloud.com',
};

export function validateEmailAddress(raw: string): EmailValidationResult {
  const trimmed = raw.trim();

  if (!trimmed) {
    return {
      valid: false,
      normalized: '',
      message: 'Enter an email address so we can let you know when orders open.',
    };
  }

  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Email addresses cannot contain spaces.',
    };
  }

  const atParts = trimmed.split('@');
  if (atParts.length < 2) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Add an @ symbol and domain, such as name@example.com.',
    };
  }
  if (atParts.length > 2) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'An email address can only have one @ symbol.',
    };
  }

  const [local, domainRaw] = atParts;
  const domain = domainRaw.toLowerCase();

  if (!local) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Enter the part of your email address before the @ symbol.',
    };
  }

  if (local.length > 64 || trimmed.length > 254) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'That email address looks longer than a valid address.',
    };
  }

  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Check the dots before the @ symbol — they cannot sit at the start, end, or side by side.',
    };
  }

  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'There is an unexpected character before the @ symbol.',
    };
  }

  if (!domain) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Add the domain after the @ symbol, such as example.com.',
    };
  }

  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Check the dots in the domain name after the @ symbol.',
    };
  }

  if (!domain.includes('.')) {
    return {
      valid: false,
      normalized: trimmed,
      message: `Add the ending on "${domain}", such as ${domain}.com or ${domain}.org.`,
    };
  }

  const labels = domain.split('.');
  for (const label of labels) {
    if (!label || label.length > 63 || !/^[a-z0-9-]+$/i.test(label) || label.startsWith('-') || label.endsWith('-')) {
      return {
        valid: false,
        normalized: trimmed,
        message: 'That domain name does not look right — check for typos after the @ symbol.',
      };
    }
  }

  const tld = labels[labels.length - 1];
  if (tld.length < 2 || !/^[a-z]{2,}$/i.test(tld)) {
    return {
      valid: false,
      normalized: trimmed,
      message: 'Check the ending of the address — it should finish with a domain like .com, .org, or .net.',
    };
  }

  if (COMMON_DOMAIN_TYPOS[domain]) {
    const suggestion = `${local}@${COMMON_DOMAIN_TYPOS[domain]}`;
    return {
      valid: false,
      normalized: trimmed,
      message: `Did you mean ${suggestion}? Check the spelling after the @ symbol.`,
    };
  }

  return {
    valid: true,
    normalized: `${local}@${domain}`,
    message: '',
  };
}

export function formatSelectionSummary(
  plan: OrderPlan,
  singleFinish: Finish,
  pairFinish: PairFinish
): string {
  if (plan === 'single') {
    return singleFinish === 'brass'
      ? 'one Porchlight in brass ($140)'
      : 'one Porchlight in black ($140)';
  }
  if (pairFinish === 'both-brass') return 'two Porchlights in brass ($250)';
  if (pairFinish === 'both-black') return 'two Porchlights in black ($250)';
  return 'two Porchlights — one brass and one black ($250)';
}
