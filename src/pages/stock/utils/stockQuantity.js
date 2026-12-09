export const STOCK_QUANTITY_DECIMALS = 3;
export const STOCK_QUANTITY_FACTOR = 10 ** STOCK_QUANTITY_DECIMALS;
export const STOCK_QUANTITY_MIN = 1 / STOCK_QUANTITY_FACTOR;
export const STOCK_QUANTITY_EPSILON = 1e-9;
// 한 번에 거래할 수 있는 최대 수량.
// 수량 * 1000이 Number.MAX_SAFE_INTEGER(≈9.007e15) 안에 남도록 1e12로 제한한다.
// 이보다 큰 수량은 화면에서 입력할 수는 있어도 0.001 단위가 유지되지 않고,
// 수량 * 시세가 Infinity가 되어 결제 금액이 0으로 계산될 수 있다.
export const STOCK_QUANTITY_MAX = 1e12;
// 거래 금액(USD) 상한. Math.round(금액 * 10000)이 안전한 정수 범위를 넘지 않게 한다.
export const STOCK_AMOUNT_MAX = Math.floor(Number.MAX_SAFE_INTEGER / 10000);

const toSafeNumber = (value, fallback = 0) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : fallback;
};

export const normalizeStockQuantity = (value) => {
  const numericValue = toSafeNumber(value, 0);
  if (!(numericValue > 0)) return 0;

  const normalized =
    Math.floor((numericValue + STOCK_QUANTITY_EPSILON) * STOCK_QUANTITY_FACTOR) /
    STOCK_QUANTITY_FACTOR;

  return normalized >= STOCK_QUANTITY_MIN ? normalized : 0;
};

export const roundStockQuantity = (value) => {
  const numericValue = toSafeNumber(value, 0);
  if (!(numericValue > 0)) return 0;

  const rounded =
    Math.round((numericValue + STOCK_QUANTITY_EPSILON) * STOCK_QUANTITY_FACTOR) /
    STOCK_QUANTITY_FACTOR;

  return rounded >= STOCK_QUANTITY_MIN ? rounded : 0;
};

export const formatStockQuantityInput = (value) => {
  const normalized = roundStockQuantity(value);
  if (!(normalized > 0)) return "";

  return normalized
    .toFixed(STOCK_QUANTITY_DECIMALS)
    .replace(/0+$/, "")
    .replace(/\.$/, "");
};

export const isStockQuantityAvailable = (requested, available) =>
  normalizeStockQuantity(requested) <=
  roundStockQuantity(available) + STOCK_QUANTITY_EPSILON;

/**
 * 입력한 수량이 한 번에 거래할 수 있는 최대 수량을 넘었는지 확인한다.
 */
export const isStockQuantityOverLimit = (value) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue > STOCK_QUANTITY_MAX;
};

/**
 * 수량이 그대로 처리해도 안전한지 확인한다. (유한한 수, 0보다 큼, 최대 수량 이하)
 */
export const isSafeStockQuantity = (value) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || !(numericValue > 0)) return false;
  if (numericValue > STOCK_QUANTITY_MAX) return false;

  return Number.isSafeInteger(
    Math.round(numericValue * STOCK_QUANTITY_FACTOR),
  );
};

/**
 * 금액(USD)이 유한하고 안전한 범위 안에 있는지 확인한다.
 */
export const isSafeStockAmount = (value) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue) || numericValue < 0) return false;

  return numericValue <= STOCK_AMOUNT_MAX;
};
