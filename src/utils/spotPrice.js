/* 日前电价计算口径（见《27年签约指导-产品逻辑与计算关系说明》4.1 / F2） */
import { SEGMENT_META } from "@/store/signingConfig";

export const HOURS = Array.from({ length: 24 }, (_, i) => i);

const SEGMENT_KEYS = SEGMENT_META.map((item) => item.key);
const SEGMENT_MAP = SEGMENT_META.reduce((map, item) => {
    map[item.key] = item;
    return map;
}, {});

export function pad2(value) {
    return String(value).padStart(2, "0");
}

export function daysInMonth(year, month) {
    return new Date(Number(year), Number(month), 0).getDate();
}

/** 库内价格为元/MWh，展示用元/kWh = ÷1000 */
export function toYuanKwh(value) {
    const num = Number(value);
    return Number.isFinite(num) ? num / 1000 : null;
}

/**
 * 公共配置时段 → 24 点归属。同一时刻出现在多个时段时按 尖 > 峰 > 平 > 谷 取第一个。
 * @returns {{ hour:number, key:string, label:string, color:string, bg:string }[]}
 */
export function resolveSegments(timeSegment) {
    const source = timeSegment || {};
    return HOURS.map((hour) => {
        const key = SEGMENT_KEYS.find((k) => (source[k] || []).includes(hour)) || "flat";
        const meta = SEGMENT_MAP[key];
        return { hour, key, label: meta.label, color: meta.color, bg: meta.bg };
    });
}

/** 24 点原始价（元/MWh）→ 明细行 */
export function buildHourRows(rawValues, timeSegment) {
    return resolveSegments(timeSegment).map((seg) => {
        const raw = Number(rawValues?.[seg.hour]);
        const hasValue = Number.isFinite(raw);
        return {
            hour: seg.hour,
            timeLabel: `${pad2(seg.hour)}:00`,
            segKey: seg.key,
            segLabel: seg.label,
            segColor: seg.color,
            segBg: seg.bg,
            raw: hasValue ? raw : null,
            yuan: hasValue ? raw / 1000 : null,
        };
    });
}

function mean(values) {
    const valid = values.filter((v) => Number.isFinite(v));
    if (!valid.length) return null;
    return valid.reduce((sum, v) => sum + v, 0) / valid.length;
}

/**
 * 24 点均价的汇总指标（入参为元/MWh，返回仍为元/MWh）
 * - avg/max/min：24 点均价、最高、最低
 * - spread：峰谷价差，按原型 F2-2 口径 =（最高价 − 最低价）× 100（元/kWh → 展示值）。
 *   入参为元/MWh，等价于 (max − min) ÷ 10。
 */
export function summarize24(rawValues, timeSegment) {
    const rows = buildHourRows(rawValues, timeSegment);
    const valid = rows.filter((row) => row.raw != null);

    let maxRow = null;
    let minRow = null;
    valid.forEach((row) => {
        if (!maxRow || row.raw > maxRow.raw) maxRow = row;
        if (!minRow || row.raw < minRow.raw) minRow = row;
    });

    return {
        avg: mean(valid.map((row) => row.raw)),
        max: maxRow ? maxRow.raw : null,
        min: minRow ? minRow.raw : null,
        maxHour: maxRow ? maxRow.hour : null,
        minHour: minRow ? minRow.hour : null,
        spread: maxRow && minRow ? (maxRow.raw - minRow.raw) / 10 : null,
    };
}

/** overview.market.daily → 月份下拉选项（默认按月份升序） */
export function buildMonthOptions(monthly, year) {
    return [...(monthly || [])]
        .filter((item) => Number.isInteger(Number(item.month)))
        .sort((a, b) => Number(a.month) - Number(b.month))
        .map((item) => {
            const month = Number(item.month);
            const expectedDays = daysInMonth(year, month);
            const days = Number(item.days) || 0;
            return {
                value: month,
                label: `${year} 年 ${month} 月`,
                days,
                expectedDays,
                incomplete: days > 0 && days < expectedDays,
                ext: Boolean(item.ext),
                extNote: item.extNote || item.ext_note || "",
            };
        });
}

/** 逐日表格按日期关键字过滤 */
export function filterDailyRows(rows, keyword) {
    const query = String(keyword || "").trim();
    if (!query) return rows;
    return rows.filter((row) => String(row.date || "").includes(query));
}

/** 前端分页 */
export function paginateRows(rows, page = 1, pageSize = 30) {
    const total = rows.length;
    const pages = Math.max(1, Math.ceil(total / pageSize));
    const current = Math.min(Math.max(1, page), pages);
    const start = (current - 1) * pageSize;
    return {
        total,
        pages,
        page: current,
        items: rows.slice(start, start + pageSize),
    };
}

/** 时刻列表 → “10-11、14-19” */
export function formatHourRanges(hours = []) {
    const sorted = [...new Set(hours)].sort((a, b) => a - b);
    if (!sorted.length) return "—";
    const parts = [];
    let start = sorted[0];
    let prev = sorted[0];
    for (let i = 1; i <= sorted.length; i += 1) {
        const current = sorted[i];
        if (current === prev + 1) {
            prev = current;
            continue;
        }
        parts.push(start === prev ? `${start}` : `${start}-${prev}`);
        start = current;
        prev = current;
    }
    return parts.join("、");
}

export function formatYuanKwh(value, digits = 4) {
    const num = Number(value);
    return Number.isFinite(num) ? num.toFixed(digits) : "—";
}

export function formatLi(value, digits = 2) {
    const num = Number(value);
    return Number.isFinite(num) ? num.toFixed(digits) : "—";
}
