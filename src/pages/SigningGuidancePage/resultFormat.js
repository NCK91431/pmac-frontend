// 签约指导结果区统一格式化：页面只负责排版，不再各自写死小数位。
export const isNil = (value) => value === null || value === undefined || value === "";

export function fmt(value, digits = 1) {
    if (isNil(value) || !Number.isFinite(Number(value))) return "—";
    return Number(value).toFixed(digits);
}

export const wan = (value) =>
    isNil(value) || !Number.isFinite(Number(value)) ? "—" : fmt(Number(value) / 10000, 2);

// 非表格展示统一用元，保留整数并加千分位
export const yuan = (value) =>
    isNil(value) || !Number.isFinite(Number(value))
        ? "—"
        : Math.round(Number(value)).toLocaleString("zh-CN");

export const price = (value) => fmt(value, 1);

export const qty = (value) => fmt(value, 1);

export const kwh = (value) =>
    isNil(value) || !Number.isFinite(Number(value)) ? "—" : fmt(Number(value) / 1000, 4);

export function pct(value, digits = 0) {
    if (isNil(value) || !Number.isFinite(Number(value))) return "—";
    return `${Number(value).toFixed(digits)}%`;
}

export const sumBy = (list, key) =>
    (list || []).reduce((total, item) => total + (Number(item?.[key]) || 0), 0);

export const monthLabel = (year, month) =>
    `${year}-${String(Number(month) || 0).padStart(2, "0")}`;
