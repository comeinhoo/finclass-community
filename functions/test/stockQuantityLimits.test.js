"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
    STOCK_QUANTITY_MAX,
    isSafeStockAmount,
    isSafeStockQuantity,
    normalizeStockQuantity,
} = require("../utils/stockQuantity");
const {
    buildStudentAutoExchangeBuyPayment,
} = require("../utils/stockAutoExchange");

// 매수 수량에 아주 큰 값을 넣으면 수량 * 가격이 Infinity가 되고,
// 그 값이 round4에서 0으로 바뀌면서 결제 금액이 0에 가까워졌다.
// (엄청난 수량을 거의 무료로 매수할 수 있던 버그의 원인)
const priceWithOverflowingQuantity = (price, quantity) => price * quantity;

test("rejects a quantity that overflows the trade amount", () => {
    const huge = Number("9".repeat(300));
    assert.equal(Number.isFinite(huge), true);
    // 화면에서 입력할 수 있는 아주 큰 수량: 수량 자체는 double로 표현되지만
    // 시세를 곱한 금액은 안전 범위를 넘어 결제 금액 계산이 무너진다.
    assert.equal(isSafeStockAmount(priceWithOverflowingQuantity(30, huge)), false);
    assert.equal(isSafeStockQuantity(huge), false);
});

test("rejects non-finite or non-positive quantities", () => {
    assert.equal(isSafeStockQuantity(Infinity), false);
    assert.equal(isSafeStockQuantity(NaN), false);
    assert.equal(isSafeStockQuantity(0), false);
    assert.equal(isSafeStockQuantity(-10), false);
    assert.equal(isSafeStockQuantity("many"), false);
});

test("accepts normal quantities and rejects anything above the limit", () => {
    assert.equal(isSafeStockQuantity(1), true);
    assert.equal(isSafeStockQuantity(99999999999), true);
    assert.equal(isSafeStockQuantity(1234.567), true);
    assert.equal(isSafeStockQuantity(STOCK_QUANTITY_MAX), true);
    assert.equal(isSafeStockQuantity(STOCK_QUANTITY_MAX + 1), false);
    assert.equal(normalizeStockQuantity(1234.5678), 1234.567);
});

test("treats non-finite trade amounts as unsafe", () => {
    assert.equal(isSafeStockAmount(Infinity), false);
    assert.equal(isSafeStockAmount(NaN), false);
    assert.equal(isSafeStockAmount(-1), false);
    assert.equal(isSafeStockAmount(0), true);
    assert.equal(isSafeStockAmount(1234.5678), true);
});

test("does not report an unaffordable order as affordable when the total overflows", () => {
    const payment = buildStudentAutoExchangeBuyPayment({
        totalUSD: Infinity,
        usdBalance: 100,
        cashBalance: 1000,
        conversionRate: 10,
        exchangeFeeRate: 0.05,
        enabled: true,
    });
    assert.equal(payment.canAfford, false);
    assert.equal(payment.autoExchangeApplied, false);
    assert.equal(payment.usdUsed, 0);
});

test("still charges the right amount for a normal order", () => {
    const payment = buildStudentAutoExchangeBuyPayment({
        totalUSD: 500,
        usdBalance: 100,
        cashBalance: 10000,
        conversionRate: 10,
        exchangeFeeRate: 0.05,
        enabled: true,
    });
    assert.equal(payment.canAfford, true);
    assert.equal(payment.autoExchangeApplied, true);
    assert.equal(payment.usdUsed, 100);
    // 남은 400 FIN를 수수료 5% 포함해 학급 화폐로 환전
    assert.equal(payment.autoExchangeSourceAmount, 42.1053);
});
