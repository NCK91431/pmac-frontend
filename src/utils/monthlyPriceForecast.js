/* 月度电价：字段字典与展示口径（外推统一由后端 /api/signing-guidance/monthly/range 提供） */

export const MONTHLY_PRICE_FIELDS = [
    { key: "bilateral", label: "月度双边" },
    { key: "curve", label: "月度集中竞争交易（市场用户负荷曲线）" },
    { key: "time_spot", label: "月度分时集中竞争交易" },
    { key: "comp", label: "月度集中竞争交易综合价" },
    { key: "monthly", label: "月度综合价" },
    { key: "coal", label: "燃煤机组" },
    { key: "gas", label: "燃气机组" },
    { key: "nuclear", label: "核电机组" },
    { key: "renew", label: "新能源机组" },
    { key: "day_ahead_inc", label: "日前市场月度综合价(含分摊)" },
    { key: "mid_long_inc", label: "月度中长期交易综合价(含分摊)" },
    { key: "comp_inc", label: "月度集中竞争交易综合价(含分摊)" },
    { key: "green", label: "批发市场绿电月度环境溢价均价" },
    { key: "day_ahead", label: "日前市场月度综合价" },
    { key: "settle", label: "结算月批发均价" },
];

export const PRICE_FIELD_KEYS = MONTHLY_PRICE_FIELDS.map((item) => item.key);

export const MONTHLY_PRICE_SERIES = [
    { key: "bilateral", label: "月度双边", color: "#2f6fd0" },
    { key: "curve", label: "月度集中竞争(负荷曲线)", color: "#5b9be6" },
    { key: "comp", label: "月度集中竞争综合价", color: "#1d9e8a" },
    { key: "monthly", label: "月度综合价", color: "#e0833c" },
    { key: "day_ahead", label: "日前市场月度综合价", color: "#d6453a" },
    { key: "settle", label: "结算月批发均价", color: "#7154c4" },
];

export const KPI_FIELDS = [
    { key: "comp", label: "月度集中竞争综合价" },
    { key: "monthly", label: "月度综合价" },
    { key: "day_ahead", label: "日前市场月度综合价" },
    { key: "settle", label: "结算月批发均价" },
];

export function monthKey(year, month) {
    return `${year}-${String(month).padStart(2, "0")}`;
}

export function monthLabel(year, month) {
    return `${String(year).slice(2)}/${String(month).padStart(2, "0")}`;
}

/** KPI：跳过空值取算术平均，保留 1 位 */
export function buildPriceKpis(months) {
    return KPI_FIELDS.map((field) => {
        const values = months.map((item) => item[field.key]).filter((v) => v != null);
        const avg = values.length ? values.reduce((sum, v) => sum + v, 0) / values.length : null;
        return { key: field.key, label: field.label, avg };
    });
}

/** 明细行：日前−集中价差 */
export function buildDetailRows(months) {
    return months.map((item) => {
        const gap = item.day_ahead != null && item.comp != null ? item.day_ahead - item.comp : null;
        return { ...item, gap, label: monthKey(item.year, item.month) };
    });
}
