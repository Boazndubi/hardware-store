// Shared input and ownership checks.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Parse a number from user input, rejecting text, negatives and (optionally) zero.
export const toAmount = (value, label, { allowZero = false } = {}) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0)) {
    throw new HttpError(400, `${label} must be ${allowZero ? 'zero or more' : 'greater than zero'}`);
  }
  return n;
};

// Every id must belong to the logged-in user's business.
// `model` is a Prisma delegate with a businessId column, e.g. prisma.branch.
export const assertOwned = async (model, ids, businessId, label) => {
  const unique = [...new Set(ids)];
  if (unique.some(id => typeof id !== 'string' || !id)) {
    throw new HttpError(400, `Invalid ${label}`);
  }
  const count = await model.count({ where: { id: { in: unique }, businessId } });
  if (count !== unique.length) throw new HttpError(404, `${label} not found`);
};

export const sendError = (res, error, fallback) => {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message });
  }
  console.error(fallback, error);
  return res.status(500).json({ error: fallback, message: error.message });
};
