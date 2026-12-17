// The rules of the house. Every one of these is checked on the server, not in
// the browser: what a person may see, what a person may change, and when a
// payment is allowed to go out.

export const ROLES = { INTAKE: 'INTAKE', ADJUSTER: 'ADJUSTER', SUPERVISOR: 'SUPERVISOR', AUDITOR: 'AUDITOR' };

export class RuleError extends Error {
  constructor(message, status = 422) {
    super(message);
    this.status = status;
  }
}

export const money = (cents) => `$${((cents ?? 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// ---- who may see what -------------------------------------------------------

// The claims a person can open at all.
export function claimScope(user, claim, ctx) {
  if (!user) return false;
  switch (user.role) {
    case 'AUDITOR':
      return true;                                   // auditors read everything
    case 'INTAKE':
      return true;                                   // intake has to find the customer and hand it on
    case 'SUPERVISOR': {
      if (!claim) return false;
      if (claim.adjuster_id) {
        const owner = ctx.people.get(claim.adjuster_id);
        return owner ? owner.team === user.team : false;
      }
      // nobody has it yet: it belongs to the office until somebody takes it
      return claim.office === user.team;
    }
    case 'ADJUSTER':
      return claim ? claim.adjuster_id === user.id : false;
    default:
      return false;
  }
}

// The claims that count for a person in the report and in the lists.
export function scopeClause(user, ctx, alias = 'c') {
  switch (user.role) {
    case 'AUDITOR':
      return { sql: '1=1', params: [] };
    case 'INTAKE':
      return { sql: '1=1', params: [] };
    case 'SUPERVISOR': {
      const team = ctx.teamMembers.get(user.team) || [];
      const ids = team.map((p) => p.id);
      if (!ids.length) return { sql: '1=0', params: [] };
      return {
        sql: `(${alias}.adjuster_id IN (${ids.map(() => '?').join(',')}))`,
        params: ids,
      };
    }
    case 'ADJUSTER':
      return { sql: `${alias}.adjuster_id = ?`, params: [user.id] };
    default:
      return { sql: '1=0', params: [] };
  }
}

export function canSeeMoney(user) {
  return user.role !== 'INTAKE';
}

export function canPay(user, claim, ctx) {
  if (!user) return false;
  if (user.role === 'ADJUSTER' || user.role === 'SUPERVISOR') {
    return claimScope(user, claim, ctx);
  }
  return false;
}

export function canChangeClaim(user, claim, ctx) {
  if (!user) return false;
  if (user.role === 'AUDITOR') return false;                 // auditors change nothing
  if (!claimScope(user, claim, ctx)) return false;
  return true;
}

// Who may change what on a claim.
export function fieldPermission(user, field) {
  if (user.role === 'AUDITOR') return false;
  switch (field) {
    case 'adjusterId':
      // intake hands claims on, supervisors move work around
      return user.role === 'SUPERVISOR' || user.role === 'INTAKE';
    case 'reserveCents':
      // intake never touches the money
      return user.role === 'SUPERVISOR' || user.role === 'ADJUSTER';
    case 'status':
      if (user.role === 'INTAKE') return true;               // a claim starts when it is handed on
      return user.role === 'SUPERVISOR' || user.role === 'ADJUSTER';
    default:
      return false;
  }
}

// ---- payments ---------------------------------------------------------------

export function checkPaymentAllowed(user, claim, ctx) {
  if (!user) throw new RuleError('Sign in first.', 401);
  if (!canPay(user, claim, ctx)) {
    throw new RuleError('You cannot pay on this claim.', 403);
  }
  if (claim.status === 'closed') {
    throw new RuleError('This claim is closed. Reopen it before paying anything on it.');
  }
  const policy = ctx.policies.get(claim.policy_id);
  if (!policy) throw new RuleError('The policy for this claim is missing, so it cannot be paid.');
  if (!claim.covered) {
    throw new RuleError(`This claim is not covered: ${claim.coverage_note || 'the loss is outside the policy.'}`);
  }
  return policy;
}

export function checkApprovalAllowed(user, payment, ctx) {
  if (!user) throw new RuleError('Sign in first.', 401);
  if (user.role === 'INTAKE' || user.role === 'AUDITOR') {
    throw new RuleError('Only an adjuster or a supervisor can sign for a payment.', 403);
  }
  if (payment.entered_by && payment.entered_by === user.id) {
    throw new RuleError('You cannot sign for a payment you entered yourself.', 403);
  }
  const limit = user.pays_up_to_cents ?? 0;
  if (limit && Math.abs(payment.amount_cents) > limit) {
    throw new RuleError(`That payment is more than your limit of ${money(limit)}.`, 403);
  }
}

export function statusLabel(status) {
  return { new: 'new', open: 'open', decided: 'decided', closed: 'closed' }[status] || status;
}
