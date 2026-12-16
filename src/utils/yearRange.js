// 年份配置：与后端 signingYears 保持一致的取值范围与默认值
const YEAR_MIN = 2000;
const YEAR_MAX = 2100;
const DEFAULT_CURVE_YEAR_START = 2026;
const DEFAULT_CURVE_YEAR_END = 2027;

export function normalizeYear(value, fallback) {
    const num = Number(value);
    return Number.isInteger(num) && num >= YEAR_MIN && num <= YEAR_MAX ? num : fallback;
}

export function buildYearOptions(start, end) {
    const from = normalizeYear(start, DEFAULT_CURVE_YEAR_START);
    const to = Math.max(normalizeYear(end, DEFAULT_CURVE_YEAR_END), from);
    const list = [];
    for (let year = from; year <= to; year += 1) list.push(year);
    return list;
}

// 市场比例曲线可导入/可选年份范围，来自 signing params 的年份配置
export function resolveCurveYearRange(signingParams) {
    const data = signingParams?.data || {};
    // 曲线可选年份以 [起始年, 结束年] 数组保存，兼容旧的拆分字段
    const range = Array.isArray(data.curveYearRange) ? data.curveYearRange : [];
    const start = normalizeYear(range[0] ?? data.curveYearStart, DEFAULT_CURVE_YEAR_START);
    const end = Math.max(
        normalizeYear(range[1] ?? data.curveYearEnd, DEFAULT_CURVE_YEAR_END),
        start
    );
    return { start, end, options: buildYearOptions(start, end) };
}
