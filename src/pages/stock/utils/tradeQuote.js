import {
  STOCK_AMOUNT_MAX,
  isSafeStockAmount,
  isSafeStockQuantity,
  normalizeStockQuantity,
} from "./stockQuantity";

const toSafeNumber = (value, fallback = 0) => {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : fallback;
};

const round4 = (value) => Math.round(toSafeNumber(value) * 10000) / 10000;
const ceil4 = (value) =>
  Math.ceil((toSafeNumber(value) - Number.EPSILON) * 10000) / 10000;

export const calculateAutoExchangeBuyPayment = ({
  totalUSD,
  balanceUSD,
  localBalance,
  conversionRate,
  exchangeFeeRate,
  enabled,
}) => {
  // 결제 금액이 Infinity/NaN이면 round4가 0으로 바꾸면서 잔액이 충분하다고
  // 잘못 판정하게 된다. 계산할 수 없는 금액은 결제 불가로 돌려준다.
  const rawTotalUSD = Number(totalUSD);
  if (!Number.isFinite(rawTotalUSD) || rawTotalUSD < 0) {
    return {
      canAfford: false,
      autoExchangeApplied: false,
      usdUsed: 0,
      autoExchangeUSD: 0,
      autoExchangeSourceAmount: 0,
      autoExchangeFeeInClassCurrency: 0,
    };
  }

  const requiredUSD = Math.max(0, round4(totalUSD));
  const availableUSD = Math.max(0, round4(balanceUSD));
  const availableLocal = Math.max(0, round4(localBalance));
  const usdUsed = Math.min(requiredUSD, availableUSD);
  const autoExchangeUSD = round4(requiredUSD - usdUsed);

  if (!(autoExchangeUSD > 0)) {
    return {
      canAfford: true,
      autoExchangeApplied: false,
      usdUsed,
      autoExchangeUSD: 0,
      autoExchangeSourceAmount: 0,
      autoExchangeFeeInClassCurrency: 0,
    };
  }

  const rate = toSafeNumber(conversionRate, 0);
  const feeRate = Math.max(0, toSafeNumber(exchangeFeeRate, 0));
  if (!enabled || !(rate > 0) || feeRate >= 1) {
    return {
      canAfford: false,
      autoExchangeApplied: false,
      usdUsed,
      autoExchangeUSD,
      autoExchangeSourceAmount: 0,
      autoExchangeFeeInClassCurrency: 0,
    };
  }

  const sourceAmount = ceil4(autoExchangeUSD / rate / (1 - feeRate));
  const feeInClassCurrency = round4(sourceAmount * feeRate);

  return {
    canAfford: availableLocal >= sourceAmount,
    autoExchangeApplied: true,
    usdUsed,
    autoExchangeUSD,
    autoExchangeSourceAmount: sourceAmount,
    autoExchangeFeeInClassCurrency: feeInClassCurrency,
  };
};

const normalizeTradeInputs = ({
  priceUSD,
  quantity,
  tradeFeeRate,
  tradeFeeMinUSD,
}) => {
  const normalizedPrice = toSafeNumber(priceUSD, 0);
  const normalizedQuantity = normalizeStockQuantity(quantity);
  const normalizedFeeRate = Math.max(0, toSafeNumber(tradeFeeRate, 0));
  const normalizedFeeMinUSD = Math.max(0, toSafeNumber(tradeFeeMinUSD, 0));

  return {
    priceUSD: normalizedPrice,
    quantity: normalizedQuantity,
    tradeFeeRate: normalizedFeeRate,
    tradeFeeMinUSD: normalizedFeeMinUSD,
  };
};

export const calculateBuyQuote = (inputs = {}) => {
  const { priceUSD, quantity, tradeFeeRate, tradeFeeMinUSD } =
    normalizeTradeInputs(inputs);

  if (!(priceUSD > 0) || !(quantity > 0)) {
    return null;
  }

  // 수량이 안전 범위를 넘거나 시세를 곱한 금액이 Infinity가 되면 견적을
  // 만들지 않는다. (예전에는 이 값이 0으로 바뀌어 거의 무료로 매수됐다)
  if (!isSafeStockQuantity(quantity)) {
    return null;
  }

  const rawGrossUSD = priceUSD * quantity;
  if (!isSafeStockAmount(rawGrossUSD) || !(rawGrossUSD > 0)) {
    return null;
  }

  const grossUSD = round4(rawGrossUSD);
  const feeUSD = Math.max(round4(grossUSD * tradeFeeRate), tradeFeeMinUSD);
  if (!isSafeStockAmount(grossUSD) || !isSafeStockAmount(feeUSD)) {
    return null;
  }

  const totalUSD = round4(grossUSD + feeUSD);
  if (!isSafeStockAmount(totalUSD) || !(totalUSD > 0)) {
    return null;
  }

  return {
    priceUSD,
    quantity,
    grossUSD,
    feeUSD,
    totalUSD,
    tradeFeeRate,
    tradeFeeMinUSD,
  };
};

export const calculateSellQuote = (inputs = {}) => {
  const { priceUSD, quantity, tradeFeeRate, tradeFeeMinUSD } =
    normalizeTradeInputs(inputs);

  if (!(priceUSD > 0) || !(quantity > 0)) {
    return null;
  }

  if (!isSafeStockQuantity(quantity)) {
    return null;
  }

  const rawGrossUSD = priceUSD * quantity;
  if (!isSafeStockAmount(rawGrossUSD) || !(rawGrossUSD > 0)) {
    return null;
  }

  const grossUSD = round4(rawGrossUSD);
  const feeUSD = Math.max(round4(grossUSD * tradeFeeRate), tradeFeeMinUSD);
  if (!isSafeStockAmount(grossUSD) || !isSafeStockAmount(feeUSD)) {
    return null;
  }

  const netUSD = round4(grossUSD - feeUSD);
  if (!isSafeStockAmount(netUSD)) {
    return null;
  }

  return {
    priceUSD,
    quantity,
    grossUSD,
    feeUSD,
    netUSD,
    tradeFeeRate,
    tradeFeeMinUSD,
  };
};

export const calculateBuyQuoteByBudget = (inputs = {}) => {
  const normalizedPrice = toSafeNumber(inputs.priceUSD, 0);
  const normalizedBudget = Math.max(0, toSafeNumber(inputs.budgetUSD, 0));
  const normalizedFeeRate = Math.max(0, toSafeNumber(inputs.tradeFeeRate, 0));
  const normalizedFeeMinUSD = Math.max(0, toSafeNumber(inputs.tradeFeeMinUSD, 0));

  if (!(normalizedPrice > 0) || !(normalizedBudget > 0)) {
    return null;
  }

  if (normalizedBudget > STOCK_AMOUNT_MAX) {
    return null;
  }

  const maxGrossByRate = normalizedBudget / (1 + normalizedFeeRate);
  const maxGrossByMinFee = normalizedBudget - normalizedFeeMinUSD;
  const maxGrossUSD = Math.min(maxGrossByRate, maxGrossByMinFee);

  if (!(maxGrossUSD > 0)) {
    return null;
  }

  const quantity = normalizeStockQuantity(maxGrossUSD / normalizedPrice);
  if (!(quantity > 0)) {
    return null;
  }

  const quote = calculateBuyQuote({
    priceUSD: normalizedPrice,
    quantity,
    tradeFeeRate: normalizedFeeRate,
    tradeFeeMinUSD: normalizedFeeMinUSD,
  });

  if (!quote || quote.totalUSD > normalizedBudget) {
    return null;
  }

  return {
    ...quote,
    budgetUSD: normalizedBudget,
    unusedUSD: round4(normalizedBudget - quote.totalUSD),
  };
};
