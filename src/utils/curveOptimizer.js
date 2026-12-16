/* 每家各最优曲线：基准曲线、候选曲线与约束处理（纯函数，便于单测） */

export function round2(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
}

function curveSum(curve) {
    return (curve || []).reduce((sum, value) => sum + (Number(value) || 0), 0);
}

// 标幺到 24 点之和 = 24，并保留 2 位小数
export function normalizeTo24(curve) {
    const arr = (curve || []).map((v) => Number(v) || 0);
    if (arr.length !== 24) return new Array(24).fill(1);
    const sum = curveSum(arr) || 1;
    const out = arr.map((v) => round2((v * 24) / sum));
    let diff = round2(24 - curveSum(out));
    let guard = 0;
    while (Math.abs(diff) >= 0.005 && guard < 240) {
        const step = diff > 0 ? 0.01 : -0.01;
        const target = diff > 0 ? Math.min(...out) : Math.max(...out);
        const index = out.indexOf(target);
        out[index] = round2(out[index] + step);
        diff = round2(24 - curveSum(out));
        guard += 1;
    }
    return out;
}

// 把曲线约束到 base ± limit，并把和修正到 24
export function fitToBase(curve, base, limit = 0.1001) {
    const arr = (curve || []).map((v) => Number(v) || 0);
    if (arr.length !== 24 || base.length !== 24) return null;
    const lo = base.map((b) => b - limit);
    const hi = base.map((b) => b + limit);
    let out = arr.map((v, h) => Math.min(hi[h], Math.max(lo[h], v)));

    for (let pass = 0; pass < 12; pass += 1) {
        const diff = 24 - curveSum(out);
        if (Math.abs(diff) < 0.005) break;
        const open = out
            .map((v, h) => h)
            .filter((h) => (diff > 0 ? out[h] < hi[h] - 1e-9 : out[h] > lo[h] + 1e-9));
        if (!open.length) break;
        const share = diff / open.length;
        open.forEach((h) => {
            out[h] = Math.min(hi[h], Math.max(lo[h], out[h] + share));
        });
    }

    out = out.map(round2);
    let diff = round2(24 - curveSum(out));
    let guard = 0;
    let cursor = 0;
    // 四舍五入后的尾差在各时点间轮转分摊，避免把误差全部压到同一个时点
    while (Math.abs(diff) >= 0.005 && guard < 240) {
        const step = diff > 0 ? 0.01 : -0.01;
        let moved = false;
        for (let k = 0; k < out.length; k += 1) {
            const h = (cursor + k) % out.length;
            const canMove =
                diff > 0 ? out[h] < hi[h] - 0.004 : out[h] > lo[h] + 0.004;
            if (!canMove) continue;
            out[h] = round2(out[h] + step);
            diff = round2(24 - curveSum(out));
            cursor = (h + 1) % out.length;
            moved = true;
            break;
        }
        if (!moved) break;
        guard += 1;
    }
    return out;
}

// 把除 except 以外的点按可调空间分配到目标合计
function balanceCurve(curve, lo, hi, target, except) {
    const out = curve.map((v) => round2(v));
    let guard = 0;
    let diff = round2(target - curveSum(out));
    while (Math.abs(diff) >= 0.005 && guard < 240) {
        const open = out
            .map((v, h) => h)
            .filter(
                (h) =>
                    h !== except &&
                    (diff > 0 ? out[h] < hi[h] - 0.004 : out[h] > lo[h] + 0.004)
            );
        if (!open.length) return null;
        const step = diff > 0 ? 0.01 : -0.01;
        open.forEach((h) => {
            if (Math.abs(diff) < 0.005) return;
            out[h] = round2(Math.min(hi[h], Math.max(lo[h], out[h] + step)));
            diff = round2(target - curveSum(out));
        });
        guard += 1;
    }
    return Math.abs(target - curveSum(out)) < 0.005 ? out : null;
}

/**
 * 手动调整基准曲线的单个时点：
 *  - 该点限制在基准 ± limit（默认 0.1）内；
 *  - 其余时点自动分摊差额，保证 24 点之和 = 24；
 *  - 若其余时点可调空间不足，返回 null（调用方应拒绝本次修改）。
 */
export function applyCurvePoint(curve, base, index, value, limit = 0.1) {
    if (!Array.isArray(base) || base.length !== 24) return null;
    if (!Number.isInteger(index) || index < 0 || index > 23) return null;
    const lo = base.map((b) => round2(b - limit));
    const hi = base.map((b) => round2(b + limit));
    const source = Array.isArray(curve) && curve.length === 24 ? curve : base;
    const fixed = source.map((v, h) => Math.min(hi[h], Math.max(lo[h], Number(v) || 0)));
    const start = balanceCurve(fixed, lo, hi, 24, -1);
    if (!start) return null;
    const next = [...start];
    next[index] = round2(Math.min(hi[index], Math.max(lo[index], Number(value) || 0)));
    return balanceCurve(next, lo, hi, 24, index);
}

// 生成候选曲线：当前曲线 + 基准 + 6 个权重方向（均在基准 ±0.1 内）
export function buildCustomCandidates(base, current, weights) {
    if (!base || base.length !== 24) return [];
    const list = [];
    const push = (curve) => {
        const fitted = fitToBase(normalizeTo24(curve), base, 0.1001);
        if (fitted) list.push(fitted);
    };
    if (Array.isArray(current) && current.length === 24) push(current);
    push(base);

    const safeWeights = Array.isArray(weights) && weights.length === 24
        ? weights.map((v) => Number(v) || 0)
        : new Array(24).fill(0);
    const mean = curveSum(safeWeights) / 24;
    const span = Math.max(...safeWeights) - Math.min(...safeWeights) || 1;
    [-1, -0.6, -0.3, 0.3, 0.6, 1].forEach((lambda) => {
        push(
            base.map(
                (b, h) => b + lambda * 0.1 * ((safeWeights[h] - mean) / span)
            )
        );
    });

    const seen = new Set();
    return list.filter((curve) => {
        const key = curve.join(",");
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

/**
 * 次优（50%）曲线：在基准与最优曲线之间按 t 插值，搜索收入最接近
 * before + 50% × (best - before) 的可行曲线。
 * - 每条候选都经过 fitToBase（24 点之和 = 24、基准 ±limit、两位小数）；
 * - 粗扫 step（默认 0.05）后在最接近的 t 附近按 fineStep（默认 0.01）细化；
 * - 距离相同时取更小的 t（偏保守）；
 * - 最优相对基准提升不足 0.5 元时返回基准曲线，ratio = 0。
 * evaluate(curve) 返回该曲线的竞价收入（沿用 year.bidFee 口径）。
 */
export function searchHalfCurve(base, best, before, evaluate, options = {}) {
    if (!Array.isArray(base) || base.length !== 24) return null;
    if (!Array.isArray(best) || best.length !== 24) return null;
    if (typeof evaluate !== "function") return null;

    const beforeFee = Number(before) || 0;
    const limit = Number.isFinite(options.limit) ? options.limit : 0.1001;
    const coarseStep =
        Number(options.step) > 0 ? Number(options.step) : 0.05;
    const fineStep =
        Number(options.fineStep) > 0 ? Number(options.fineStep) : 0.01;
    const baseCurve = base.map((v) => Number(v) || 0);
    const bestCurve = best.map((v) => Number(v) || 0);

    const bestFee = Number(evaluate(bestCurve));
    if (!Number.isFinite(bestFee) || bestFee <= beforeFee + 0.5) {
        return { curve: [...baseCurve], fee: beforeFee, ratio: 0, t: 0 };
    }

    const target = beforeFee + 0.5 * (bestFee - beforeFee);
    const curveAt = (t) =>
        fitToBase(
            baseCurve.map((b, h) => b + t * (bestCurve[h] - b)),
            baseCurve,
            limit
        );

    let pick = null;
    const consider = (t) => {
        const curve = curveAt(t);
        if (!curve) return;
        const fee = Number(evaluate(curve));
        if (!Number.isFinite(fee)) return;
        const distance = Math.abs(fee - target);
        if (
            !pick ||
            distance < pick.distance - 1e-9 ||
            (Math.abs(distance - pick.distance) <= 1e-9 && t < pick.t)
        ) {
            pick = { curve, fee, t, distance };
        }
    };

    const coarseCount = Math.round(1 / coarseStep);
    for (let i = 0; i <= coarseCount; i += 1) {
        consider(i * coarseStep);
    }
    if (!pick) return null;

    const fineStart = Math.max(0, pick.t - coarseStep);
    const fineEnd = Math.min(1, pick.t + coarseStep);
    const fineCount = Math.round((fineEnd - fineStart) / fineStep);
    for (let i = 0; i <= fineCount; i += 1) {
        consider(fineStart + i * fineStep);
    }

    const gain = bestFee - beforeFee;
    const ratio = gain > 0 ? round2((pick.fee - beforeFee) / gain) : 0;
    return { curve: pick.curve, fee: pick.fee, ratio, t: pick.t };
}
