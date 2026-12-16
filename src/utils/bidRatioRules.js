// 签约指导「竞价配置」三项占比的强制区间
export const BID_RATIO_RULES = {
    fixRatio: { label: "固定价格占比", min: 50, max: 60, rangeText: "50-60%" },
    bidMonRatio: { label: "联动月度占比", min: 20, max: 30, rangeText: "20-30%" },
    spotRatio: { label: "联动现货占比", min: 15, max: 25, rangeText: "15-25%" },
};

// 展示顺序：固定价格 → 联动月度 → 联动现货
export const BID_RATIO_KEYS = ["fixRatio", "bidMonRatio", "spotRatio"];

export function clampBidRatio(key, value) {
    const rule = BID_RATIO_RULES[key];
    if (!rule) return Number(value) || 0;
    const num = Number(value);
    if (!Number.isFinite(num)) return rule.min;
    return Math.min(rule.max, Math.max(rule.min, Math.round(num)));
}

export function normalizeBidRatios(bid = {}) {
    const result = { ...bid };
    BID_RATIO_KEYS.forEach((key) => {
        result[key] = clampBidRatio(key, bid[key]);
    });
    return result;
}

export function validateBidRatios(bid = {}) {
    for (const key of BID_RATIO_KEYS) {
        const rule = BID_RATIO_RULES[key];
        const value = Number(bid[key]);
        if (!Number.isFinite(value) || value < rule.min || value > rule.max) {
            return `${rule.label}只能设置 ${rule.rangeText}`;
        }
    }
    const sum = BID_RATIO_KEYS.reduce((total, key) => total + (Number(bid[key]) || 0), 0);
    if (sum !== 100) return `三项占比合计须为 100%，当前为 ${sum}%`;
    return "";
}
