/* 履约保函测算（口径见《27年签约指导-产品逻辑与计算关系说明》3.1 / 5.1） */

export const BOND_MIN = 200; // 万元

export const BOND_GRADES = [
    { value: "AA", label: "AA（比率 7%）", rate: 0.07 },
    { value: "AAA3", label: "AAA 连续三年（20%）", rate: 0.2 },
    { value: "AAA", label: "AAA（12%）", rate: 0.12 },
    { value: "A", label: "A（4%）", rate: 0.04 },
    { value: "B", label: "B（0%）", rate: 0 },
    { value: "C", label: "C（0%）", rate: 0 },
    { value: "D", label: "D（0%）", rate: 0 },
];

export const BOND_GRADE_MAP = Object.fromEntries(
    BOND_GRADES.map((item) => [item.value, item])
);

export function calcBondRetail({ qty, grade, k }) {
    const safeQty = Math.max(0, Number(qty) || 0);
    const safeK = Math.max(0, Number(k) || 0);
    const rate = BOND_GRADE_MAP[grade]?.rate || 0;
    const raw = (safeQty * safeK) / 100;
    const hitMin = raw < BOND_MIN;
    const req = hitMin ? BOND_MIN : raw;
    const need = req / (1 + rate);
    const free = need * rate;
    const unit = safeQty > 0 ? (need / safeQty) * 100 : 0;
    return {
        raw,
        hitMin,
        req,
        need,
        free,
        unit,
        unitLabel: "分/kWh",
        unitName: "折合单位电量",
        rate,
    };
}

export function calcBondVpp({ cap, hours, grade }) {
    const safeCap = Math.max(0, Number(cap) || 0);
    const safeHours = Math.max(0, Number(hours) || 0);
    const rate = BOND_GRADE_MAP[grade]?.rate || 0;
    const genKwh = safeCap * 1000 * safeHours;
    const raw = genKwh / 1000000;
    const hitMin = raw < BOND_MIN;
    const req = hitMin ? BOND_MIN : raw;
    const need = req / (1 + rate);
    const free = need * rate;
    const unit = genKwh > 0 ? (need * 10000000) / genKwh : 0;
    return {
        raw,
        hitMin,
        req,
        need,
        free,
        unit,
        unitLabel: "元/MWh",
        unitName: "折合单位发电量",
        rate,
        genKwh,
    };
}
