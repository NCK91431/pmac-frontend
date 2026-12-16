export const isNum = (value) =>
    value !== null && value !== undefined && value !== "" && Number.isFinite(Number(value));

export const fmt = (value, digits = 2) =>
    isNum(value) ? Number(value).toFixed(digits) : "—";

export const pct = (value, digits = 1) =>
    isNum(value) ? `${(Number(value) * 100).toFixed(digits)}%` : "—";

export const hourLabel = (hour) => `${String(Number(hour) || 0).padStart(2, "0")}:00`;

export const dateLabel = (date) => (date ? String(date).slice(5) : "—");

export const monthLabel = (ym) => {
    const text = String(ym || "");
    if (!/^\d{4}-\d{2}$/.test(text)) return text || "—";
    return `${text.slice(0, 4)}-${text.slice(5, 7)}`;
};

// 饼图/曲线统一色板
export const COLORS = {
    green: "#2f8f57",
    blue: "#3b82f6",
    amber: "#e8a33d",
    gray: "#94a3b8",
    red: "#dc2626",
};
