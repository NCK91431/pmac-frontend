import test from "node:test";
import assert from "node:assert/strict";
import {
    normalizeTo24,
    fitToBase,
    buildCustomCandidates,
    applyCurvePoint,
    searchHalfCurve,
} from "../src/utils/curveOptimizer.js";

const sum = (list) => list.reduce((s, v) => s + v, 0);
const round2 = (v) => Math.round(v * 100) / 100;

test("normalizeTo24 让 24 点之和等于 24 且保留两位小数", () => {
    const curve = new Array(24).fill(400).map((v, h) => v + h * 10);
    const out = normalizeTo24(curve);
    assert.equal(out.length, 24);
    assert.ok(Math.abs(sum(out) - 24) < 0.005);
    out.forEach((v) => assert.equal(v, round2(v)));
});

test("fitToBase 约束到基准 ±0.1 且和仍为 24", () => {
    const base = new Array(24).fill(1);
    const wild = new Array(24).fill(1).map((v, h) => (h < 12 ? 1.5 : 0.5));
    const out = fitToBase(wild, base);
    assert.ok(Math.abs(sum(out) - 24) < 0.005);
    out.forEach((v, h) => {
        assert.ok(v >= base[h] - 0.1001);
        assert.ok(v <= base[h] + 0.1001);
    });
});

test("buildCustomCandidates 含基准且全部满足约束", () => {
    const base = normalizeTo24(new Array(24).fill(1).map((v, h) => 1 + (h % 6) * 0.05));
    const weights = new Array(24).fill(0).map((v, h) => (h < 8 ? 5 : 1));
    const list = buildCustomCandidates(base, new Array(24).fill(1), weights);
    assert.ok(list.length >= 2 && list.length <= 8);
    const keys = new Set(list.map((c) => c.join(",")));
    assert.equal(keys.size, list.length);
    list.forEach((curve) => {
        assert.ok(Math.abs(sum(curve) - 24) < 0.005);
        curve.forEach((v, h) => {
            assert.ok(v >= base[h] - 0.1001);
            assert.ok(v <= base[h] + 0.1001);
            assert.equal(v, round2(v));
        });
    });
});

test("applyCurvePoint 改一点后其余时点自动分摊，和仍为 24 且不越界", () => {
    const base = normalizeTo24(new Array(24).fill(1).map((v, h) => 1 + (h % 6) * 0.05));
    const out = applyCurvePoint(base, base, 5, base[5] + 0.07);
    assert.ok(out);
    assert.ok(Math.abs(sum(out) - 24) < 0.005);
    assert.equal(out[5], round2(base[5] + 0.07));
    out.forEach((v, h) => {
        assert.ok(v >= round2(base[h] - 0.1) - 1e-9);
        assert.ok(v <= round2(base[h] + 0.1) + 1e-9);
        assert.equal(v, round2(v));
    });
});

test("applyCurvePoint 超出基准 ±0.1 时按边界截断", () => {
    const base = new Array(24).fill(1);
    const out = applyCurvePoint(base, base, 3, 1.9);
    assert.ok(out);
    assert.equal(out[3], 1.1);
    assert.ok(Math.abs(sum(out) - 24) < 0.005);
});

const makeBase = () => new Array(24).fill(1);
// 前 12 时点 1.1、后 12 时点 0.9，和仍为 24，且每个点都在基准 ±0.1 内
const makeBest = () => {
    const curve = new Array(24).fill(1);
    for (let h = 0; h < 12; h += 1) curve[h] = 1.1;
    for (let h = 12; h < 24; h += 1) curve[h] = 0.9;
    return curve;
};
const weightFirstHalf = new Array(24).fill(0).map((_, h) => (h < 12 ? 1 : 0));
const linearFee = (curve) =>
    curve.reduce((total, value, h) => total + value * weightFirstHalf[h], 0);

test("searchHalfCurve 单调评估下达成约 50% 增量", () => {
    const base = makeBase();
    const best = makeBest();
    const before = linearFee(base);
    const target = before + 0.5 * (linearFee(best) - before);
    const result = searchHalfCurve(base, best, before, linearFee);
    assert.ok(result);
    assert.ok(Math.abs(result.ratio - 0.5) <= 0.03);
    assert.ok(Math.abs(result.fee - target) <= 0.3);
});

test("searchHalfCurve 返回曲线满足和=24、基准±0.1、两位小数", () => {
    const base = makeBase();
    const best = makeBest();
    const result = searchHalfCurve(base, best, linearFee(base), linearFee);
    assert.ok(result);
    assert.equal(result.curve.length, 24);
    assert.ok(Math.abs(sum(result.curve) - 24) < 0.005);
    result.curve.forEach((v, h) => {
        assert.ok(v >= base[h] - 0.1001);
        assert.ok(v <= base[h] + 0.1001);
        assert.equal(v, round2(v));
    });
});

test("searchHalfCurve 最优无提升时返回基准曲线且比例为 0", () => {
    const base = makeBase();
    const before = linearFee(base);
    const result = searchHalfCurve(base, base, before, linearFee);
    assert.ok(result);
    assert.equal(result.ratio, 0);
    assert.equal(result.t, 0);
    assert.deepEqual(result.curve, base);
});

test("searchHalfCurve 非线性评估下仍收敛到 50% 目标", () => {
    const base = makeBase();
    const best = makeBest();
    const before = linearFee(base);
    const gain = linearFee(best) - before;
    const firstHalfSum = (curve) =>
        curve.slice(0, 12).reduce((total, value) => total + value, 0);
    // 收入随调整幅度平方增长：50% 目标对应 x = √0.5
    const squareFee = (curve) => {
        const x = Math.max(0, Math.min(1, (firstHalfSum(curve) - 12) / 1.2));
        return before + gain * x * x;
    };
    const result = searchHalfCurve(base, best, before, squareFee);
    assert.ok(result);
    assert.ok(Math.abs(result.ratio - 0.5) <= 0.05);
});

test("searchHalfCurve 距离相同时取更小的 t", () => {
    const base = makeBase();
    const best = makeBest();
    const before = linearFee(base);
    const fixed = before + 0.6;
    const result = searchHalfCurve(base, best, before, () => fixed);
    assert.ok(result);
    assert.equal(result.t, 0);
    assert.deepEqual(result.curve, base);
});
