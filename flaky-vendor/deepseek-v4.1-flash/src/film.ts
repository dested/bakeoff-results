export const FILM_DAY = {
  seed: 7717,
  charge: {
    silentPaid: 0.09,
    silentNot: 0.06,
    errorPaid: 0.07,
    errorNot: 0.05,
    falseDecline: 0.1,
    double: 0.16,
    slow: 0.14,
    busy: 0.04,
  },
  refund: { silentPaid: 0.14, errorNot: 0.1 },
  look: { silent: 0.02, error: 0.03 },
  events: { lost: 0.2, twice: 0.2, wrong: 0.1, lateMs: 5000 },
  down: [{ fromMs: 16000, toMs: 32000 }],
}
