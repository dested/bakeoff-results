import { ClaimStatus, Role } from '../types';

export function formatMoney(cents: number | null | undefined, showZero = true): string {
  if (cents === null || cents === undefined) return '—';
  if (cents === 0 && !showZero) return '$0';
  const sign = cents < 0 ? '−' : '';
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}$${dollars.toLocaleString('en-US')}.${String(rem).padStart(2, '0')}`;
}

export function formatMoneyWhole(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '—';
  const sign = cents < 0 ? '−' : '';
  const dollars = Math.round(Math.abs(cents) / 100);
  return `${sign}$${dollars.toLocaleString('en-US')}`;
}

export function parseDollarsToCents(input: string): number | null {
  const cleaned = input.replace(/[$,\s]/g, '').trim();
  if (!cleaned) return null;
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const [d, c = ''] = cleaned.split('.');
  return parseInt(d, 10) * 100 + parseInt(c.padEnd(2, '0'), 10);
}

export function centsToDollarInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return '';
  return (cents / 100).toFixed(2);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function statusBadgeClass(status: ClaimStatus): string {
  switch (status) {
    case 'new':
      return 'bg-[#EEF1F5] text-[#3B4856] border-[#D5DCE4]';
    case 'open':
      return 'bg-[#EBF3FB] text-[#18497E] border-[#C5DCF4]';
    case 'decided':
      return 'bg-[#F2EEFA] text-[#56358E] border-[#D8CCF0]';
    case 'closed':
      return 'bg-[#EEEDE8] text-[#555C59] border-[#D9D6CC]';
  }
}

export function statusLabel(status: ClaimStatus): string {
  switch (status) {
    case 'new':
      return 'New';
    case 'open':
      return 'Open';
    case 'decided':
      return 'Decided';
    case 'closed':
      return 'Closed';
  }
}

export function roleBadgeClass(role: Role): string {
  switch (role) {
    case 'INTAKE':
      return 'bg-[#EAF1F4] text-[#224B5A] border-[#C6DCE4]';
    case 'ADJUSTER':
      return 'bg-[#E8F2EC] text-[#1B4332] border-[#C1DEC9]';
    case 'SUPERVISOR':
      return 'bg-[#FEF4E2] text-[#8D5008] border-[#F4D9A7]';
    case 'AUDITOR':
      return 'bg-[#F3EEF8] text-[#53367A] border-[#D9CBEB]';
  }
}

export function roleLabel(role: Role): string {
  switch (role) {
    case 'INTAKE':
      return 'Intake';
    case 'ADJUSTER':
      return 'Adjuster';
    case 'SUPERVISOR':
      return 'Supervisor';
    case 'AUDITOR':
      return 'Auditor';
  }
}

export function productBadgeClass(product: string): string {
  switch (product) {
    case 'HOME':
      return 'bg-[#F4EFE6] text-[#6B4B1E] border-[#E3D6BF]';
    case 'CAR':
      return 'bg-[#EDF2F7] text-[#2A4365] border-[#CBD8E6]';
    case 'BOAT':
      return 'bg-[#E8F4F4] text-[#1A535C] border-[#BFE0E0]';
    default:
      return 'bg-[#F0EFEA] text-[#4C5853] border-[#D9D6CC]';
  }
}

export function formatHistoryValue(field: string, value: any): string {
  if (value === null || value === undefined) return '—';
  if (field === 'reserveCents' || field === 'estimateCents') {
    return typeof value === 'number' ? formatMoney(value) : String(value);
  }
  if (typeof value === 'object') {
    if (value.amountCents !== undefined) {
      const parts = [value.id, formatMoney(value.amountCents)];
      if (value.payee) parts.push(value.payee);
      if (value.source) parts.push(value.source);
      if (value.status) parts.push(String(value.status).toUpperCase());
      return parts.filter(Boolean).join(' · ');
    }
    if (value.id && value.status) return `${value.id} (${value.status})`;
    return JSON.stringify(value);
  }
  return String(value);
}

export function formatHistoryField(field: string): string {
  switch (field) {
    case 'status':
      return 'Status';
    case 'reserveCents':
      return 'Reserve';
    case 'estimateCents':
      return 'Estimate';
    case 'adjusterId':
      return 'Adjuster';
    case 'payment':
      return 'Payment';
    case 'paymentApproved':
      return 'Second Signature';
    case 'paymentVoided':
      return 'Payment Voided';
    case 'recovery':
      return 'Recovery';
    case 'place':
      return 'Place';
    case 'whatHappened':
      return 'Incident Facts';
    default:
      return field;
  }
}
