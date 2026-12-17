'use strict';
// A single, unquoted mailbox at a dotted DNS domain.
function validEmail(value) {
  if (typeof value !== 'string' || value.length > 254) return false;
  const [local, host, ...extra] = value.split('@');
  if (!local || !host || extra.length || local.length > 64) return false;
  if (
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..')
  )
    return false;
  const labels = host.split('.');
  return (
    labels.length > 1 &&
    /^(?:[a-z]{2,}|xn--[a-z0-9-]+)$/i.test(labels.at(-1)) &&
    labels.every((label) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label))
  );
}
if (typeof module !== 'undefined') module.exports = validEmail;
