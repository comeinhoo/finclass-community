const STOCK_QUANTITY_DECIMALS = 3;
const STOCK_QUANTITY_FACTOR = 10 ** STOCK_QUANTITY_DECIMALS;
const STOCK_QUANTITY_MIN = 1 / STOCK_QUANTITY_FACTOR;
const STOCK_QUANTITY_EPSILON = 1e-9;
// 한 번에 거래할 수 있는 최대 수량.
// 소수 3자리를 정수로 바꾼 값(수량 * 1000)이 Number.MAX_SAFE_INTEGER(≈9.007e15)
// 안에 남도록 1e12로 제한한다. 이보다 큰 수량은 배정밀도에서 0.001 단위가
// 유지되지 않고, 금액 계산이 Infinity/NaN으로 흘러 실제 결제 금액이 0으로
// 무너질 수 있다.
const STOCK_QUANTITY_MAX = 1e12;
// 거래 금액(USD) 상한. Math.round(금액 * 10000)이 안전한 정수 범위를 넘지 않게 한다.
const STOCK_AMOUNT_MAX = Math.floor(Number.MAX_SAFE_INTEGER / 10000);

const toSafeNumber = (value, fallback = 0) => {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) ? numericValue : fallback;
};

const normalizeStockQuantity = (value) => {
    const numericValue = toSafeNumber(value, 0);
    if (!(numericValue > 0)) return 0;

    const normalized =
        Math.floor((numericValue + STOCK_QUANTITY_EPSILON) * STOCK_QUANTITY_FACTOR) /
        STOCK_QUANTITY_FACTOR;

    return normalized >= STOCK_QUANTITY_MIN ? normalized : 0;
};

const roundStockQuantity = (value) => {
    const numericValue = toSafeNumber(value, 0);
    if (!(numericValue > 0)) return 0;

    const rounded =
        Math.round((numericValue + STOCK_QUANTITY_EPSILON) * STOCK_QUANTITY_FACTOR) /
        STOCK_QUANTITY_FACTOR;

    return rounded >= STOCK_QUANTITY_MIN ? rounded : 0;
};

const isStockQuantityAvailable = (requested, available) =>
    normalizeStockQuantity(requested) <=
    roundStockQuantity(available) + STOCK_QUANTITY_EPSILON;

const isStockQuantityOverLimit = (value) => {
    const numericValue = Number(value);
    return Number.isFinite(numericValue) && numericValue > STOCK_QUANTITY_MAX;
};

/**
 * 매수/매도 요청 수량이 그대로 처리해도 안전한지 확인한다.
 * - 유한한 수, 0보다 큼, 최대 수량 이하
 * - 0.001 단위 정수로 바꿨을 때 안전한 정수 범위 안
 */
const isSafeStockQuantity = (value) => {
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
const isSafeStockAmount = (value) => {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue) || numericValue < 0) return false;

    return numericValue <= STOCK_AMOUNT_MAX;
};

module.exports = {
    STOCK_QUANTITY_DECIMALS,
    STOCK_QUANTITY_FACTOR,
    STOCK_QUANTITY_MIN,
    STOCK_QUANTITY_MAX,
    STOCK_QUANTITY_EPSILON,
    STOCK_AMOUNT_MAX,
    normalizeStockQuantity,
    roundStockQuantity,
    isStockQuantityAvailable,
    isStockQuantityOverLimit,
    isSafeStockQuantity,
    isSafeStockAmount,
};
