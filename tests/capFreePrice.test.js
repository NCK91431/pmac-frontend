import test from "node:test";
import assert from "node:assert/strict";
import { findCapFreePrice } from "../src/utils/signingGuidanceEngine.js";

const TOL = 0.005;
// 合成返还函数：400 以下不触顶，400 以上线性增加
const refundAt = (price) => Math.max(price - 400, 0);

test("全区间无返还时返回上界", () => {
    assert.equal(findCapFreePrice(refundAt, 300, 390, TOL), 390);
});

test("最低价已触顶时返回 null", () => {
    assert.equal(findCapFreePrice(refundAt, 410, 500, TOL), null);
});

test("部分区间触顶时返回封顶边界", () => {
    const price = findCapFreePrice(refundAt, 300, 500, TOL);
    assert.ok(price !== null);
    assert.ok(price >= 399.99);
    assert.ok(refundAt(price) <= TOL);
    assert.ok(refundAt(price + 0.01) > TOL);
});

test("返还恒为 0 时返回上界", () => {
    assert.equal(findCapFreePrice(() => 0, 100, 200, TOL), 200);
});

test("返还恒为正时返回 null", () => {
    assert.equal(findCapFreePrice(() => 1, 100, 200, TOL), null);
});

test("上界小于下界时返回 null", () => {
    assert.equal(findCapFreePrice(refundAt, 500, 400, TOL), null);
});
