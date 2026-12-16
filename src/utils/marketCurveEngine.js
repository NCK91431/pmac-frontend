/* 市场比例曲线计算引擎：全部为纯函数，入参为后端返回的逐日原始年度占比 */

export const HOURS = Array.from({ length: 24 }, (_, i) => i);

/** 逐日归一化：占比 ÷ 当日合计 × 24（合计 24、均值 1） */
export function normalizeDay(shares) {
    const total = (shares || []).reduce((sum, v) => sum + Number(v || 0), 0);
    if (!total) return new Array(24).fill(0);
    return shares.map((v) => (Number(v) / total) * 24);
}

/** 月度聚合：当月各日原始值按小时求和，再归一化到 24 点均值 1；无数据月份为 null */
export function buildMonthlyCurves(days) {
    return Array.from({ length: 12 }, (_, index) => {
        const month = index + 1;
        const raw = new Array(24).fill(0);
        let total = 0;
        days.forEach((day) => {
            if (Number(day.date.slice(5, 7)) !== month) return;
            day.shares.forEach((v, h) => {
                const value = Number(v || 0);
                raw[h] += value;
                total += value;
            });
        });
        if (!total) return null;
        return raw.map((v) => (v / total) * 24);
    });
}

/** 月度用电占比：当月原始年度占比求和，保留 2 位（合计 100） */
export function buildMonthlyShares(days) {
    const sums = new Array(12).fill(0);
    days.forEach((day) => {
        const month = Number(day.date.slice(5, 7)) - 1;
        sums[month] += day.shares.reduce((sum, v) => sum + Number(v || 0), 0);
    });
    return sums.map((v) => Number(v.toFixed(2)));
}

/** 单日原始占比（占全年电量 %） */
export function buildDailyShares(days, date) {
    const day = days.find((item) => item.date === date);
    return day ? day.shares.map(Number) : null;
}

/** 单日归一化曲线 */
export function buildDailyCurve(days, date) {
    const shares = buildDailyShares(days, date);
    return shares ? normalizeDay(shares) : null;
}
