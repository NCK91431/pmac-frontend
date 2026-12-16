// 27 年签约指导 · 测算引擎（纯函数，无 store / DOM 依赖）
// 单位：电价 元/MWh，电量 MWh，金额 元（页面换算万元）
//
// 口径来源：《签约指导页完整逻辑交接文档-第三方复刻用》2026-11-25 版
// 本文件集中存放全部计算：标准平价、竞价封顶（逐月）、峰谷调节、成本逐月分摊与毛利。
// 成本逐日分摊与毛利。调用方只负责取数与参数装配，不再写任何公式。
//
// 所有业务参数（时段、区域比价、固定价上下限、80/20 标准平价比例、
// 基准年、外推系数、全年日均价）均由调用方从配置/数据源传入。

const HOURS = 24;

const sum = (arr) => arr.reduce((s, v) => s + (Number(v) || 0), 0);
const mean = (arr) => (arr.length ? sum(arr) / arr.length : 0);
const zero24 = () => new Array(HOURS).fill(0);
const one24 = () => new Array(HOURS).fill(1);

function mapGet(map, key) {
    if (!map) return undefined;
    if (typeof map.get === "function") return map.get(key);
    return map[key];
}

export function clamp(v, min, max) {
    return Math.min(max, Math.max(min, Number(v) || 0));
}

export function round(v, digits = 2) {
    const p = 10 ** digits;
    return Math.round((Number(v) || 0) * p) / p;
}

// 归一化到合计 24（均值 1）
export function normalizeCurve(curve) {
    const arr = Array.isArray(curve) && curve.length === HOURS ? curve.map((v) => Number(v) || 0) : one24();
    const total = sum(arr);
    if (!total) return one24();
    return arr.map((v) => (v * HOURS) / total);
}

// 归一化到合计 1（月度集中典型曲线）
export function unitCurve(curve) {
    const arr = Array.isArray(curve) && curve.length === HOURS ? curve.map((v) => Number(v) || 0) : null;
    if (!arr) return new Array(HOURS).fill(1 / HOURS);
    const total = sum(arr);
    if (!total) return new Array(HOURS).fill(1 / HOURS);
    return arr.map((v) => v / total);
}

// 价格曲线标幺（均值 1，和≈24）
export function spotRatioCurve(spot24) {
    const avg = mean(spot24);
    if (!avg) return one24();
    return spot24.map((v) => (Number(v) || 0) / avg);
}

export function weightedPrice(price24, q24) {
    const qSum = sum(q24);
    if (!qSum) return 0;
    return price24.reduce((s, p, h) => s + (Number(p) || 0) * (Number(q24[h]) || 0), 0) / qSum;
}

export function monthQ(q24) {
    return sum(q24);
}

// 全年日前均价：文档口径 = 12 个月月均价的简单平均（不是逐日天数加权）
export function yearSpotAvgFromMonthly(months) {
    const list = (months || [])
        .map((item) => Number(item?.avg_price ?? item?.avgPrice))
        .filter((value) => Number.isFinite(value) && value > 0);
    return list.length ? sum(list) / list.length : 0;
}

// 有效数字：null / undefined / 空串不参与计算（避免 Number(null) = 0 污染均价）
function finiteOrNaN(value) {
    if (value === null || value === undefined || value === "") return NaN;
    return Number(value);
}

/**
 * 年度批发用户电能量结算均价：
 * 取目标年各月「结算月批发均价」settle，按各月电量权重 month_weight 加权平均。
 * 缺失月的外推由后端月度接口按年份完成，这里不再自行推算。
 * 仅统计 settle 与 month_weight 均有效的月份，并回传覆盖/外推/缺失月数。
 */
export function annualSettleFromMonthly(months) {
    const list = Array.isArray(months) ? months : [];
    let weighted = 0;
    let weightSum = 0;
    let covered = 0;
    let extrapolated = 0;
    let missing = 0;
    list.forEach((item) => {
        const settle = finiteOrNaN(item?.settle);
        const weight = finiteOrNaN(item?.month_weight);
        if (!Number.isFinite(settle) || !Number.isFinite(weight) || weight <= 0) {
            missing += 1;
            return;
        }
        weighted += settle * weight;
        weightSum += weight;
        covered += 1;
        if (item?.source && item.source !== "actual") extrapolated += 1;
    });
    return {
        value: weightSum > 0 ? weighted / weightSum : null,
        months: covered,
        weightSum,
        extrapolatedMonths: extrapolated,
        missingMonths: missing,
    };
}

// 缺 11/12 月电价时，按 10 月 24 点均价 ×（本月基准价 / 10 月基准价）外推
export function extrapolatePrice(octDaily, monthBasePrice, octBasePrice) {
    if (!octDaily || !octDaily.avg24) return null;
    const ratio = octBasePrice ? (monthBasePrice ?? octBasePrice) / octBasePrice : 1;
    return {
        avg24: octDaily.avg24.map((v) => v * ratio),
        avg_price: (octDaily.avg_price || 0) * ratio,
        extrapolated: true,
    };
}

// 批量价·日前标幺：某月固定价 = 批量价 ×（该月日前均价 ÷ 全年日均价）
export function batchFixPrice(fixPrice, monthAvg, yearAvg) {
    const base = Number(fixPrice) || 0;
    const mAvg = Number(monthAvg);
    const yAvg = Number(yearAvg);
    if (!Number.isFinite(mAvg) || !Number.isFinite(yAvg) || yAvg <= 0) return base;
    return base * (mAvg / yAvg);
}

// 某月的日前分时比例曲线（均值 1）
export function ratioCurveOf(monthly) {
    const avg24 = Array.isArray(monthly?.avg24) && monthly.avg24.length === HOURS ? monthly.avg24 : null;
    return avg24 ? spotRatioCurve(avg24) : one24();
}

/**
 * 竞价关联曲线：
 *  - 自定义模式：返回配置曲线；
 *  - 标准模式：按 fixCurveRefs[month-1] 取本月（cur）或上月（prev）；
 *    1 月没有上一年 12 月数据时，或上月缺失时，回退本月并标记 fallback。
 */
export function resolveBcurve(bidCfg, month, marketMap) {
    if (bidCfg?.curveMode === "custom") {
        return { curve: normalizeCurve(bidCfg.customCurve), ref: "custom", fallback: false };
    }
    const ref = (bidCfg?.fixCurveRefs || [])[month - 1] === "prev" ? "prev" : "cur";
    if (ref === "prev" && month > 1) {
        const prev = mapGet(marketMap, month - 1);
        if (prev?.avg24) return { curve: ratioCurveOf(prev), ref, fallback: false };
    }
    return {
        curve: ratioCurveOf(mapGet(marketMap, month)),
        ref,
        fallback: ref === "prev",
    };
}

/**
 * 标准平价电能量分时价：
 *  - 月度：月基准价 × 日前比例 × 80% + 日前价 × 20%（比例来自全局配置，页面只读）
 *  - 年度：当月批发市场结算均价 × 当月日前分时比例
 *    当月结算均价缺失时，才回退目标年 12 个月按电量加权的年度均价
 *    （见 annualSettleFromMonthly）
 */
export function calcStandard(std, ctx, settings) {
    const { q24, spot24, monthBasePrice } = ctx;
    const ratio = spotRatioCurve(spot24);
    let price24;
    if (std.type === "year") {
        const monthSettle = finiteOrNaN(ctx.marketSettle);
        const annualSettle = Number(settings?.std?.annualSettle);
        const settleUse =
            Number.isFinite(monthSettle) && monthSettle > 0
                ? monthSettle
                : Number.isFinite(annualSettle)
                  ? annualSettle
                  : 0;
        price24 = ratio.map((k) => settleUse * k);
    } else {
        const configMon = Number(std?.monRatio);
        const configSpot = Number(std?.spotRatio);
        const monRatio = Number.isFinite(Number(settings?.std?.monRatio))
            ? Number(settings.std.monRatio)
            : configMon;
        const spotRatio = Number.isFinite(Number(settings?.std?.spotRatio))
            ? Number(settings.std.spotRatio)
            : configSpot;
        const mr = Number.isFinite(monRatio) ? monRatio / 100 : 0;
        const sr = Number.isFinite(spotRatio) ? spotRatio / 100 : 0;
        price24 = ratio.map(
            (k, h) => (Number(monthBasePrice) || 0) * k * mr + (Number(spot24[h]) || 0) * sr
        );
    }
    return { price24, energyPrice: weightedPrice(price24, q24) };
}

// 竞价：固定价 + 联动月度 + 联动现货；固定价含煤电联动并按配置上下限截断
export function calcBid(bid, ctx, settings) {
    const { q24, spot24, monthBasePrice, bcurve } = ctx;
    const coalAdj = bid.coalOn
        ? Math.trunc((Number(bid.ceciSettle) - Number(bid.ceciSign)) / 100) * (Number(bid.coalUnit) || 0)
        : 0;
    const spotAvg = mean(spot24);
    const yearSpotAvg = Number(settings?.yearSpotAvg);
    const fixBase =
        bid.fixMode === "batch"
            ? batchFixPrice(bid.fixPrice, spotAvg, yearSpotAvg)
            : Number((bid.fixPrices || [])[ctx.month - 1] ?? bid.fixPrice ?? 0);
    const fixMin = Number(settings?.bid?.fixMin);
    const fixMax = Number(settings?.bid?.fixMax);
    const rawFix = fixBase + coalAdj;
    const effFix =
        Number.isFinite(fixMin) && Number.isFinite(fixMax) ? clamp(rawFix, fixMin, fixMax) : rawFix;
    const price24 = bcurve.map(
        (k, h) =>
            ((bid.fixRatio || 0) / 100) * effFix * k +
            ((bid.bidMonRatio || 0) / 100) * (Number(monthBasePrice) || 0) * k +
            ((bid.spotRatio || 0) / 100) * (Number(spot24[h]) || 0)
    );
    return { price24, energyPrice: weightedPrice(price24, q24), effFix, coalAdj, fixBase };
}

// 单月封顶：上限 = 标平电能量价 × 竞价上限比例 + 批发分摊单价；
// 比较值 = 竞价电能量价 + 约定价差 + 批发分摊单价（分摊两边抵消），不含峰谷。
// capCfg: { enabled, mode: "policy" | "manual", price }；关闭时 cap = null、refundPer = 0。
export function calcCapZone(stdPrice, bidPrice, wholesale, capRatio, spread = 0, capCfg = null) {
    const cfg = capCfg || {};
    const wholesaleUnit = Number(wholesale) || 0;
    const compare = (Number(bidPrice) || 0) + (Number(spread) || 0) + wholesaleUnit;
    if (cfg.enabled === false) return { cap: null, refundPer: 0 };
    const policyCap = () => {
        const ratio = Number(capRatio);
        if (!Number.isFinite(ratio)) return null;
        return (Number(stdPrice) || 0) * (ratio / 100) + wholesaleUnit;
    };
    let cap = policyCap();
    if (cfg.mode === "manual") {
        const manual = finiteOrNaN(cfg.price);
        if (Number.isFinite(manual) && manual > 0) cap = manual;
    }
    if (cap === null) return { cap: null, refundPer: 0 };
    return { cap, refundPer: Math.max(compare - cap, 0) };
}

// 封顶返还回退：在 [low, high] 内找最大的、refundAt(price) <= tol 的价格。
// refundAt 需单调不减；区间内最低价已触顶时返回 null。
export function findCapFreePrice(refundAt, low, high, tol = 0.005) {
    if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) return null;
    if (refundAt(low) > tol) return null;
    if (refundAt(high) <= tol) return high;
    let lo = low;
    let hi = high;
    for (let i = 0; i < 60; i += 1) {
        const mid = (lo + hi) / 2;
        if (refundAt(mid) <= tol) lo = mid;
        else hi = mid;
        if (hi - lo <= 1e-6) break;
    }
    return lo;
}

const emptyPeakValley = () => ({
    peakAdj: 0,
    valleyRefund: 0,
    net: 0,
    unitNet: 0,
    actualPeak: 0,
    actualValley: 0,
});

// 过渡性峰谷调节（逐日口径）：后端返回的月度汇总 + 配置组选择的区域目标比价。
// 净调节 = 峰加 + 谷返（谷返可为负）；折合单价分母为整月电量。
export function calcPeakValley(pv, summary, regions, scale = 1) {
    if (!pv || !pv.on || pv.type === "flat") return emptyPeakValley();
    const target = regions?.[pv.region];
    if (!target || !summary) return emptyPeakValley();
    const settle = Number(summary.settle) || 0;
    const monthQ = (Number(summary.monthQ) || 0) * scale;
    if (!settle || !monthQ) return emptyPeakValley();
    const qPeak = (Number(summary.qPeak) || 0) * scale;
    const qValley = (Number(summary.qValley) || 0) * scale;
    const peakAdj = qPeak * (Number(target[0]) - (Number(summary.actPeak) || 0)) * settle;
    const valleyRefund = qValley * (Number(target[1]) - (Number(summary.actValley) || 0)) * settle;
    const net = peakAdj + valleyRefund;
    return {
        peakAdj,
        valleyRefund,
        net,
        unitNet: net / monthQ,
        actualPeak: Number(summary.actPeak) || 0,
        actualValley: Number(summary.actValley) || 0,
    };
}

// 外推月（无逐日数据）的近似：当月 24 点均价 + 月度电量按配置时段估算。
// 仅在逐日汇总缺失且该月为外推月时使用，避免两种口径互相污染。
export function calcPeakValleyApprox(pv, q24, spot24, regions, peakHours, valleyHours, settle) {
    if (!pv || !pv.on || pv.type === "flat") return emptyPeakValley();
    const target = regions?.[pv.region];
    const avgSpot = mean(spot24);
    const Q = sum(q24);
    const price = Number(settle) || 0;
    if (!target || !avgSpot || !Q || !price) return emptyPeakValley();
    const actualPeak = mean(peakHours.map((h) => Number(spot24[h]) || 0)) / avgSpot;
    const actualValley = mean(valleyHours.map((h) => Number(spot24[h]) || 0)) / avgSpot;
    const qPeak = sum(peakHours.map((h) => Number(q24[h]) || 0));
    const qValley = sum(valleyHours.map((h) => Number(q24[h]) || 0));
    const peakAdj = qPeak * (Number(target[0]) - actualPeak) * price;
    const valleyRefund = qValley * (Number(target[1]) - actualValley) * price;
    const net = peakAdj + valleyRefund;
    return { peakAdj, valleyRefund, net, unitNet: net / Q, actualPeak, actualValley };
}

/**
 * 单客户单月测算
 * ctx: {
 *   month, q24, spot24, monthBasePrice, marketSettle（当月结算均价，年度标平与峰谷近似用）, marketMap,
 *   pvSummary, pvApprox, qtyScale, extrapolated, bcurve?
 * }
 * config: 配置组 config（见 createDefaultGroupConfig）
 * settings: 全局配置（标准80/20、区域比价、固定价上下限、竞价上限、全年日均价）
 */
export function calcMonth(config, ctx, settings) {
    const Q = monthQ(ctx.q24);
    if (!Q) return null;
    const resolved = ctx.bcurve
        ? { curve: ctx.bcurve, ref: "given", fallback: false }
        : resolveBcurve(config.bid, ctx.month, ctx.marketMap);
    const std = calcStandard(config.std, ctx, settings);
    const bid = calcBid(config.bid, { ...ctx, bcurve: resolved.curve }, settings);
    const wholesale = Number(config.adjust?.wholesale) || 0;
    const spread = Number(config.adjust?.spread) || 0;
    const bidCfg = config.bid || {};
    const capCfg = {
        enabled: bidCfg.capEnabled !== false,
        mode: bidCfg.capMode === "manual" ? "manual" : "policy",
        price: Array.isArray(bidCfg.capPrices) ? bidCfg.capPrices[ctx.month - 1] : null,
    };
    const cap = calcCapZone(
        std.energyPrice,
        bid.energyPrice,
        wholesale,
        settings?.bid?.capRatio,
        spread,
        capCfg
    );
    const scale = (Number(ctx.qtyScale) || 0) / 100;
    const pv = ctx.pvSummary
        ? calcPeakValley(config.pv, ctx.pvSummary, settings?.pv?.regions, scale)
        : ctx.pvApprox
          ? calcPeakValleyApprox(
                config.pv,
                ctx.q24,
                ctx.spot24,
                settings?.pv?.regions,
                settings?.pv?.peakHours || [],
                settings?.pv?.valleyHours || [],
                ctx.marketSettle
            )
          : emptyPeakValley();

    const stdUnit = std.energyPrice + wholesale + spread + pv.unitNet;
    const bidUnit = bid.energyPrice + wholesale + spread - cap.refundPer + pv.unitNet;
    // 封顶前价与上限比较口径一致：电能量价 + 批发分摊 + 约定价差，不含峰谷
    const bidPreUnit = bid.energyPrice + wholesale + spread;
    const monthPrice = Number.isFinite(Number(ctx.monthBasePrice)) ? Number(ctx.monthBasePrice) : null;
    const stdFee = Q * stdUnit;
    const bidFee = Q * bidUnit;
    const plan =
        config.plan === "std" ? "std" : config.plan === "bid" ? "bid" : stdFee >= bidFee ? "std" : "bid";

    return {
        month: ctx.month,
        q: Q,
        stdPrice: std.energyPrice,
        bidPrice: bid.energyPrice,
        stdUnit,
        bidUnit,
        bidPreUnit,
        bidCappedUnit: bidPreUnit - cap.refundPer,
        monthPrice,
        stdFee,
        bidFee,
        refundPer: cap.refundPer,
        refund: cap.refundPer * Q,
        cap: cap.cap,
        pvNet: pv.net,
        pvUnitNet: pv.unitNet,
        effFix: bid.effFix,
        fixBase: bid.fixBase,
        curveRef: resolved.ref,
        curveFallback: resolved.fallback,
        plan,
        fee: plan === "std" ? stdFee : bidFee,
        extrapolated: Boolean(ctx.extrapolated),
    };
}

/**
 * 单客户年度测算（2027 甲方口径）：
 *  - 封顶逐月判断：每月返还 = max(竞价电能量价 + 约定价差 − 标平电能量价 × 系数, 0) × 当月电量；
 *  - 年度返还 = 各月返还之和，不再全年统一封顶；
 *  - 峰谷净额在封顶之后按各月单独叠加；
 *  - follow 按该客户年度 max(标平, 竞价) 选择。
 */
export function calcClientYear(rows, config, settings) {
    const Q = sum(rows.map((r) => r.q));
    if (!Q) {
        return {
            q: 0,
            fee: 0,
            stdFee: 0,
            bidFee: 0,
            stdPrice: 0,
            bidPrice: 0,
            stdEnergyPrice: 0,
            bidPre: 0,
            bidCapped: 0,
            cap: null,
            refund: 0,
            pvNet: 0,
            plan: "std",
            planLabel: "标准平价",
        };
    }
    const wholesale = Number(config.adjust?.wholesale) || 0;
    const spread = Number(config.adjust?.spread) || 0;
    const sumPvNet = sum(rows.map((r) => r.pvNet));
    const sumStdFee = sum(rows.map((r) => r.q * (r.stdPrice + wholesale + spread)));
    const sumBidPre = sum(rows.map((r) => r.q * (r.bidPrice + wholesale + spread)));
    // 年度返还 = 各月返还之和（逐月封顶，不再全年统一计算）
    const sumRefund = sum(rows.map((r) => r.refund));
    const yearBidPre = sumBidPre / Q;
    const yearRefundPer = sumRefund / Q;
    const yearBidCapped = yearBidPre - yearRefundPer;
    const yearBidFee = Q * yearBidCapped + sumPvNet;
    const yearStdFeeActual = sumStdFee + sumPvNet;
    const capQ = sum(rows.filter((r) => r.cap !== null && r.cap !== undefined).map((r) => r.q));
    const yearCap = capQ
        ? sum(rows.filter((r) => r.cap !== null && r.cap !== undefined).map((r) => r.q * r.cap)) / capQ
        : null;
    const plan =
        config.plan === "std"
            ? "std"
            : config.plan === "bid"
              ? "bid"
              : yearStdFeeActual >= yearBidFee
                ? "std"
                : "bid";
    const fee = plan === "std" ? yearStdFeeActual : yearBidFee;
    return {
        q: Q,
        fee,
        stdFee: yearStdFeeActual,
        bidFee: yearBidFee,
        stdPrice: yearStdFeeActual / Q,
        bidPrice: yearBidFee / Q,
        stdEnergyPrice: sum(rows.map((r) => r.q * r.stdPrice)) / Q,
        bidPre: yearBidPre,
        bidCapped: yearBidCapped,
        cap: yearCap,
        refund: sumRefund,
        pvNet: sumPvNet,
        plan,
        planLabel: plan === "std" ? "标准平价" : "竞价配置",
    };
}

// 多客户年度汇总
export function aggregateClientYears(list) {
    const Q = sum(list.map((y) => y.q));
    if (!Q) {
        return {
            q: 0,
            fee: 0,
            avgPrice: 0,
            stdFee: 0,
            bidFee: 0,
            stdPrice: 0,
            bidPrice: 0,
            bidPre: 0,
            bidCapped: 0,
            refund: 0,
            pvNet: 0,
            winner: "std",
            diff: 0,
        };
    }
    const stdFee = sum(list.map((y) => y.stdFee));
    const bidFee = sum(list.map((y) => y.bidFee));
    const fee = sum(list.map((y) => y.fee));
    return {
        q: Q,
        fee,
        avgPrice: fee / Q,
        stdFee,
        bidFee,
        stdPrice: stdFee / Q,
        bidPrice: bidFee / Q,
        bidPre: sum(list.map((y) => y.q * (Number(y.bidPre) || 0))) / Q,
        bidCapped: sum(list.map((y) => y.q * (Number(y.bidCapped) || 0))) / Q,
        refund: sum(list.map((y) => y.refund)),
        pvNet: sum(list.map((y) => y.pvNet)),
        winner: stdFee > bidFee ? "std" : bidFee > stdFee ? "bid" : "tie",
        diff: Math.abs(stdFee - bidFee),
    };
}

// 单月模式的逐月汇总：综合价 = 总费用 / 总电量
export function calcYear(rows) {
    const Q = sum(rows.map((r) => r.q));
    if (!Q) {
        return {
            q: 0,
            fee: 0,
            avgPrice: 0,
            stdFee: 0,
            bidFee: 0,
            stdPrice: 0,
            bidPrice: 0,
            bidPre: 0,
            bidCapped: 0,
            refund: 0,
            pvNet: 0,
            winner: "std",
            diff: 0,
        };
    }
    const fee = sum(rows.map((r) => r.fee));
    const stdFee = sum(rows.map((r) => r.stdFee));
    const bidFee = sum(rows.map((r) => r.bidFee));
    const bidPreUnit = sum(rows.map((r) => r.q * (Number(r.bidPreUnit) || 0))) / Q;
    const bidCappedUnit = sum(rows.map((r) => r.q * (Number(r.bidCappedUnit) || 0))) / Q;
    return {
        q: Q,
        fee,
        avgPrice: fee / Q,
        stdFee,
        bidFee,
        stdPrice: sum(rows.map((r) => r.stdPrice * r.q)) / Q,
        bidPrice: sum(rows.map((r) => r.bidPrice * r.q)) / Q,
        bidPre: bidPreUnit,
        bidCapped: bidCappedUnit,
        refund: sum(rows.map((r) => r.refundPer * r.q)),
        pvNet: sum(rows.map((r) => r.pvNet)),
        winner: stdFee > bidFee ? "std" : bidFee > stdFee ? "bid" : "tie",
        diff: Math.abs(stdFee - bidFee),
    };
}

function buildCoeffMap(coefficients) {
    if (!coefficients) return null;
    if (typeof coefficients.get === "function") return coefficients;
    if (Array.isArray(coefficients)) {
        return new Map(coefficients.map((item) => [item.id, item]));
    }
    return new Map(Object.entries(coefficients));
}

// 年分月权重由市场比例曲线派生（见参数配置页「市场比例曲线数据导入」），
// 缺失时不再使用静态兜底值，由上层阻断并提示。

function legacyCostRows(config, customer, months, ctx) {
    const {
        covAnnual,
        covMonth,
        bilShare,
        priceBil,
        priceCent,
        marketMap,
        annualQ,
        bilY,
        centY,
        flexRatio,
    } = ctx;
    const scale = ctx.scale;
    const residual = config.cost?.bilCurve === "residual";
    const rows = [];
    months.forEach((cm) => {
        if (!cm || !cm.q_mwh) return;
        const mk = marketMap.get(cm.month) || {};
        const offShare = unitCurve(mk.typical_curve);
        const weight = (Number(mk.month_weight) || 0) / 100;
        const monthBilQ = bilY * weight;
        const monthCentAnnualQ = centY * weight;
        const q24 = (cm.hours || []).map((v) => (Number(v) || 0) * scale);
        const q = sum(q24) || (Number(cm.q_mwh) || 0) * scale;
        const monthCentQ = q * covMonth;
        const marketMonthPrice = Number(mk.month_base_price) || 0;
        // 年度合约有效价 = 固定价部分 × (1−灵活比例) + 当月月度集中典型曲线均价 × 灵活比例
        const monthBilPrice = priceBil * (1 - flexRatio) + marketMonthPrice * flexRatio;
        const monthCentPrice = priceCent * (1 - flexRatio) + marketMonthPrice * flexRatio;
        const bilCost = monthBilQ * monthBilPrice;
        const centCost = monthCentAnnualQ * monthCentPrice;
        const monthCentCost = monthCentQ * marketMonthPrice;
        const spot24 = Array.isArray(mk.avg24) ? mk.avg24 : zero24();
        const bBil = residual
            ? unitCurve(q24.map((value, h) => Math.max(0, value - monthCentQ * offShare[h])))
            : offShare;
        let spotCost = 0;
        q24.forEach((value, h) => {
            const contracted = monthBilQ * bBil[h] + monthCentAnnualQ * offShare[h] + monthCentQ * offShare[h];
            spotCost += (value - contracted) * (Number(spot24[h]) || 0);
        });
        const contractCost = bilCost + centCost + monthCentCost;
        const adjustPrice = ctx.adjustPriceOf(cm.month);
        const allocCost = q * adjustPrice;
        rows.push({
            customerId: customer.id,
            customerName: customer.name,
            customerCode: customer.code,
            month: cm.month,
            q,
            contractCost,
            spotCost,
            adjustPrice,
            allocCost,
            cost: contractCost + spotCost + allocCost,
            bilQ: monthBilQ,
            centQ: monthCentAnnualQ,
            monthCentQ,
            bilPrice: monthBilPrice,
            centPrice: monthCentPrice,
            monthCentPrice: marketMonthPrice,
            bilCost,
            centCost,
            monthCentCost,
            spotQ: q - monthBilQ - monthCentAnnualQ - monthCentQ,
            dailyBasis: false,
            extrapolated: Boolean(cm.extrapolated),
        });
    });
    return rows;
}

/**
 * 成本测算（逐客户逐月）
 * customers: [{ id, name, scale, months: [{ month, q_mwh, hours, extrapolated }] }]
 * marketMonthly: [{ month, month_base_price, month_weight, typical_curve, avg24 }]
 * options.coefficients: 后端逐日系数 Map/数组（cost measurements）
 *
 * 逐日主路径（BIL/CENT 官方曲线）：
 *   bilY = Y × bilShare；centY = Y × centShare
 *   其中 covAnnual = bilShare + centShare，均相对客户年度总用电量，bilShare 上限 40%
 *   monQ = 当月电量 × covMonth
 *   spotCost = spotBase×scale − bilY×aBil − centY×aCent − monQ×aMon
 * 系数缺失 / remain 模式 / 月份不完整时，整客户回退月度典型曲线（dailyBasis=false）。
 */
export function calcCost(config, customers, marketMonthly, options = {}) {
    const costCfg = config.cost || {};
    // 年度合约覆盖率与双边占比均相对客户年度总用电量；双边占比上限 40%
    const covAnnual = clamp(Number(costCfg.covAnnual) || 0, 0, 100) / 100;
    const covMonth = clamp(Number(costCfg.covMonth) || 0, 0, 100) / 100;
    const bilShare = Math.min(clamp(Number(costCfg.bilShare) || 0, 0, 40) / 100, covAnnual);
    const centShare = Math.max(0, covAnnual - bilShare);
    const priceBil = Number(costCfg.priceBil) || 0;
    const priceCent = Number(costCfg.priceCent) || 0;
    // 年度交易电能量固定价部分受上下限约束（政策：燃煤基准价上浮 20%、下浮 30%）
    const annualFixMin = Number(options?.settings?.cost?.annualFixMin);
    const annualFixMax = Number(options?.settings?.cost?.annualFixMax);
    const clampAnnual = (value) => {
        const price = Number(value) || 0;
        return Number.isFinite(annualFixMin) && Number.isFinite(annualFixMax)
            ? clamp(price, annualFixMin, annualFixMax)
            : price;
    };
    const fixedBil = clampAnnual(priceBil);
    const fixedCent = clampAnnual(priceCent);
    // 灵活价格电量比例：年度双边/集中中按当月月度集中典型曲线均价执行的部分
    const flexRatio = clamp(Number(costCfg.flexRatio) || 0, 0, 100) / 100;
    const marketMap = new Map((marketMonthly || []).map((m) => [Number(m.month), m]));
    const coeffMap = buildCoeffMap(options.coefficients);
    const residual = costCfg.bilCurve === "residual";
    // 售电成本侧月度分摊及返还电价：12 个月，元/MWh
    const monthlyAdjust = Array.isArray(options?.monthlyAdjust) ? options.monthlyAdjust : [];
    const adjustPriceOf = (month) => Number(monthlyAdjust[Number(month) - 1]) || 0;

    const rows = [];
    customers.forEach((customer) => {
        const months = (customer.months || []).filter((m) => m && m.q_mwh > 0);
        if (!months.length) return;
        const scale = (Number(customer.scale) || 100) / 100;
        const coeff = coeffMap ? coeffMap.get(Number(customer.id)) || coeffMap.get(customer.id) : null;
        const coeffMonths = new Map((coeff?.months || []).map((item) => [Number(item.month), item]));
        const complete = Boolean(coeff?.months?.length) && months.every((m) => coeffMonths.has(Number(m.month)));
        const useDaily = !residual && complete;

        if (useDaily) {
            const annualQ = (Number(coeff.annualQ) || 0) * scale;
            const bilY = annualQ * bilShare;
            const centY = annualQ * centShare;
            coeff.months.forEach((cm) => {
                const mk = marketMap.get(Number(cm.month)) || {};
                const q = (Number(cm.q) || 0) * scale;
                const monthBilQ = bilY * (Number(cm.bilShare) || 0);
                const monthCentQ = centY * (Number(cm.centShare) || 0);
                const monQ = q * covMonth;
                const marketMonthPrice = Number(mk.month_base_price) || 0;
                // 有效价 = 固定价部分（受上下限约束）× (1−灵活比例) + 当月月度集中均价 × 灵活比例
                const bilPriceEff = fixedBil * (1 - flexRatio) + marketMonthPrice * flexRatio;
                const centPriceEff = fixedCent * (1 - flexRatio) + marketMonthPrice * flexRatio;
                const bilCost = monthBilQ * bilPriceEff;
                const centCost = monthCentQ * centPriceEff;
                const monthCentCost = monQ * marketMonthPrice;
                const contractCost = bilCost + centCost + monthCentCost;
                const spotCost =
                    (Number(cm.spotBase) || 0) * scale -
                    bilY * (Number(cm.aBil) || 0) -
                    centY * (Number(cm.aCent) || 0) -
                    monQ * (Number(cm.aMon) || 0);
                const adjustPrice = adjustPriceOf(cm.month);
                const allocCost = q * adjustPrice;
                rows.push({
                    customerId: customer.id,
                    customerName: customer.name,
                    customerCode: customer.code,
                    month: Number(cm.month),
                    q,
                    contractCost,
                    spotCost,
                    adjustPrice,
                    allocCost,
                    cost: contractCost + spotCost + allocCost,
                    bilQ: monthBilQ,
                    centQ: monthCentQ,
                    monthCentQ: monQ,
                    bilPrice: bilPriceEff,
                    centPrice: centPriceEff,
                    monthCentPrice: marketMonthPrice,
                    bilCost,
                    centCost,
                    monthCentCost,
                    spotQ: q - monthBilQ - monthCentQ - monQ,
                    dailyBasis: true,
                    extrapolated: months.find((m) => Number(m.month) === Number(cm.month))?.extrapolated || false,
                });
            });
        } else {
            const annualQ = sum(months.map((m) => (Number(m.q_mwh) || 0) * scale));
            const bilY = annualQ * bilShare;
            const centY = annualQ * centShare;
            rows.push(
                ...legacyCostRows(config, customer, months, {
                    covAnnual,
                    covMonth,
                    bilShare,
                    priceBil: fixedBil,
                    priceCent: fixedCent,
                    flexRatio,
                    marketMap,
                    annualQ,
                    bilY,
                    centY,
                    scale,
                    adjustPriceOf,
                })
            );
        }
    });

    const q = sum(rows.map((r) => r.q));
    const cost = sum(rows.map((r) => r.cost));
    return {
        rows,
        q,
        cost,
        unitCost: q ? cost / q : 0,
        bilQ: sum(rows.map((r) => r.bilQ)),
        centQ: sum(rows.map((r) => r.centQ)),
        monthCentQ: sum(rows.map((r) => r.monthCentQ)),
        spotQ: sum(rows.map((r) => r.spotQ)),
        bilCost: sum(rows.map((r) => r.bilCost)),
        centCost: sum(rows.map((r) => r.centCost)),
        monthCentCost: sum(rows.map((r) => r.monthCentCost)),
        spotCost: sum(rows.map((r) => r.spotCost)),
        allocCost: sum(rows.map((r) => r.allocCost)),
        dailyBasis: rows.length ? rows.every((r) => r.dailyBasis) : false,
    };
}

export function calcMargin(income, cost, q) {
    const gross = (Number(income) || 0) - (Number(cost) || 0);
    return {
        income: Number(income) || 0,
        cost: Number(cost) || 0,
        gross,
        rate: income ? (gross / income) * 100 : 0,
        unit: q ? gross / q : 0,
        q,
    };
}

/**
 * 逐月毛利：
 *  - 收入按客户年度实际采用模式（std/bid）取逐月单价 × 月电量，为逐月实际发生额；
 *  - 封顶逐月判断，年度返还 = 各月返还之和，不再按年度差额跨月分摊；
 *  - 毛利 = 同客户同月收入 − 同月成本。
 */
export function buildMonthlyMargin(clientRows, costRows, clientYear) {
    const mode = clientYear?.plan === "std" ? "std" : "bid";
    const rows = (clientRows || [])
        .filter((row) => row && row.month)
        .slice()
        .sort((a, b) => Number(a.month) - Number(b.month));
    if (!rows.length) return [];
    const costMap = new Map((costRows || []).map((row) => [Number(row.month), row]));
    return rows.map((row) => {
        const q = Number(row.q) || 0;
        const unit = mode === "std" ? Number(row.stdUnit) || 0 : Number(row.bidUnit) || 0;
        const income = q * unit;
        const cost = Number(costMap.get(Number(row.month))?.cost) || 0;
        const gross = income - cost;
        return {
            month: Number(row.month),
            q,
            income,
            cost,
            gross,
            rate: income ? (gross / income) * 100 : 0,
            unit: q ? gross / q : 0,
            extrapolated: Boolean(row.extrapolated),
        };
    });
}

/**
 * 单日 24 点合约分解：
 *   bil[h]  = 年度双边全年电量 × 当日该小时占全年比例 / 100
 *   cent[h] = 年度集中全年电量 × 当日该小时占全年比例 / 100
 *   mon[h]  = 当日用电量 × 月度覆盖率 × 月度集中典型曲线
 *   spot[h] = 当日用电 − (双边 + 年集 + 月集)
 * bilCurve='residual'（剩余贴近）时，双边按 (当日负荷 − 当日年集) 的剩余形状归一化分解，
 * 双边总量保持不变。
 */
export function decomposeDaily(payload = {}) {
    const q = Array.isArray(payload.q24) && payload.q24.length === HOURS ? payload.q24.map((v) => Number(v) || 0) : zero24();
    const prices =
        Array.isArray(payload.prices) && payload.prices.length === HOURS
            ? payload.prices.map((v) => Number(v) || 0)
            : zero24();
    const bilShares = Array.isArray(payload.bilShares) ? payload.bilShares : [];
    const centShares = Array.isArray(payload.centShares) ? payload.centShares : [];
    const bOff = unitCurve(payload.bOff);
    const bilY = Number(payload.bilY) || 0;
    const centY = Number(payload.centY) || 0;
    const covMonth = Number(payload.covMonth) || 0;
    const dayQ = sum(q);

    let bil = zero24();
    const cent = zero24();
    const mon = zero24();
    for (let h = 0; h < HOURS; h += 1) {
        bil[h] = (bilY * (Number(bilShares[h]) || 0)) / 100;
        cent[h] = (centY * (Number(centShares[h]) || 0)) / 100;
        mon[h] = dayQ * covMonth * bOff[h];
    }
    if (payload.bilCurve === "residual" || payload.bilCurve === "remain") {
        const dayBilQ = sum(bil);
        const shape = q.map((value, h) => Math.max(0, value - cent[h]));
        const shapeSum = sum(shape);
        if (shapeSum > 0) bil = shape.map((value) => (dayBilQ * value) / shapeSum);
    }
    const longTerm = zero24();
    const spot = zero24();
    for (let h = 0; h < HOURS; h += 1) {
        longTerm[h] = bil[h] + cent[h] + mon[h];
        spot[h] = q[h] - longTerm[h];
    }
    return { q, bil, cent, mon, spot, price: prices, longTerm };
}

/** 多日 24 点曲线按小时合计；日前价取各日该小时均价。 */
export function aggregateDaily(list = []) {
    const result = {
        q: zero24(),
        bil: zero24(),
        cent: zero24(),
        mon: zero24(),
        spot: zero24(),
        longTerm: zero24(),
        price: zero24(),
    };
    let count = 0;
    (list || []).forEach((item) => {
        if (!item) return;
        ["q", "bil", "cent", "mon", "spot", "longTerm", "price"].forEach((key) => {
            const arr = item[key] || [];
            for (let h = 0; h < HOURS; h += 1) result[key][h] += Number(arr[h]) || 0;
        });
        count += 1;
    });
    if (count) result.price = result.price.map((value) => value / count);
    return result;
}
