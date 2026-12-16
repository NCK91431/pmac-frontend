import test from "node:test";
import assert from "node:assert/strict";
import {
    BID_RATIO_KEYS,
    BID_RATIO_RULES,
    clampBidRatio,
    normalizeBidRatios,
    validateBidRatios,
} from "../src/utils/bidRatioRules.js";

test("竞价占比展示顺序为固定价格、联动月度、联动现货", () => {
    assert.deepEqual(BID_RATIO_KEYS, ["fixRatio", "bidMonRatio", "spotRatio"]);
    assert.deepEqual(
        BID_RATIO_KEYS.map((key) => BID_RATIO_RULES[key].rangeText),
        ["50-60%", "20-30%", "15-25%"]
    );
});

test("clampBidRatio 把越界值限制在区间内", () => {
    assert.equal(clampBidRatio("fixRatio", 45), 50);
    assert.equal(clampBidRatio("fixRatio", 65), 60);
    assert.equal(clampBidRatio("bidMonRatio", 35), 30);
    assert.equal(clampBidRatio("bidMonRatio", 19), 20);
    assert.equal(clampBidRatio("spotRatio", 10), 15);
    assert.equal(clampBidRatio("spotRatio", 26), 25);
});

test("normalizeBidRatios 修正历史配置", () => {
    const result = normalizeBidRatios({ fixRatio: 45, bidMonRatio: 35, spotRatio: 20 });
    assert.deepEqual(result, { fixRatio: 50, bidMonRatio: 30, spotRatio: 20 });
});

test("validateBidRatios 拒绝越界并说明允许范围", () => {
    assert.match(
        validateBidRatios({ fixRatio: 61, bidMonRatio: 20, spotRatio: 19 }),
        /固定价格占比只能设置 50-60%/
    );
    assert.match(
        validateBidRatios({ fixRatio: 50, bidMonRatio: 20, spotRatio: 26 }),
        /联动现货占比只能设置 15-25%/
    );
});

test("validateBidRatios 拒绝合计不为 100", () => {
    assert.match(
        validateBidRatios({ fixRatio: 50, bidMonRatio: 20, spotRatio: 20 }),
        /合计须为 100%/
    );
});

test("validateBidRatios 接受区间内且合计 100 的组合", () => {
    assert.equal(validateBidRatios({ fixRatio: 50, bidMonRatio: 30, spotRatio: 20 }), "");
    assert.equal(validateBidRatios({ fixRatio: 60, bidMonRatio: 20, spotRatio: 20 }), "");
});
