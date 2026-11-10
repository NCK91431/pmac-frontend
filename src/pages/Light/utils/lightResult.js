function toNumber(value, fallback = 0) {
    if (value === null || value === undefined || value === "") return fallback;
    const num = Number(value);
    return Number.isFinite(num) ? num : fallback;
}

function firstDefined(...values) {
    return values.find(
        (value) => value !== undefined && value !== null && value !== ""
    );
}

function toNullableNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
}

export function resolveSizingMetrics(resultData = {}) {
    const data = resultData || {};

    const newPv = toNumber(
        firstDefined(data.new_pv_capacity_kw, data.PV_cap_kw),
        0
    );
    const newEss = toNumber(
        firstDefined(data.new_storage_capacity_kwh, data.ESS_cap_kwh),
        0
    );
    const newPower = toNumber(
        firstDefined(data.new_storage_power_kw, data.P_max_charge_kw),
        0
    );

    const existingPv = toNumber(data.existing_pv_capacity_kw, 0);
    const existingEss = toNumber(data.existing_storage_capacity_kwh, 0);
    const existingPower = toNumber(data.existing_storage_power_kw, 0);

    const totalPv = toNumber(
        firstDefined(data.total_pv_capacity_kw, existingPv + newPv),
        existingPv + newPv
    );
    const totalEss = toNumber(
        firstDefined(data.total_storage_capacity_kwh, existingEss + newEss),
        existingEss + newEss
    );
    const totalPower = toNumber(
        firstDefined(data.total_storage_power_kw, existingPower + newPower),
        existingPower + newPower
    );

    const annualNetCashflow = toNumber(
        firstDefined(data.annual_net_cashflow, data.annual_savings),
        0
    );
    const newInvestment = toNumber(
        firstDefined(data.new_project_investment, data.investment_cost),
        0
    );
    const demandChangePercent = toNumber(
        firstDefined(data.demand_change_percent, data.daily_peak),
        0
    );

    let roiPercent = toNullableNumber(data.roi_percent);
    if (roiPercent === null) {
        const ratio = toNullableNumber(data.ROI);
        if (ratio !== null) {
            roiPercent = ratio * 100;
        } else if (newInvestment > 0 && annualNetCashflow > 0) {
            roiPercent = (annualNetCashflow / newInvestment) * 100;
        }
    }

    let paybackYears = toNullableNumber(data.simple_payback_years);
    if (
        paybackYears === null &&
        annualNetCashflow > 0 &&
        newInvestment > 0
    ) {
        paybackYears = newInvestment / annualNetCashflow;
    }

    let candidate = data.candidate_project || null;
    if (typeof candidate === "string") {
        try {
            candidate = JSON.parse(candidate);
        } catch {
            candidate = null;
        }
    }
    const rec = data.investment_recommended;

    return {
        isRecommended: !(
            rec === false ||
            rec === 0 ||
            rec === "0" ||
            rec === "false"
        ),
        mode: data.investment_mode || "pv_storage",
        newPv,
        newEss,
        newPower,
        existingPv,
        existingEss,
        existingPower,
        totalPv,
        totalEss,
        totalPower,
        annualNetCashflow,
        newInvestment,
        demandChangePercent,
        roiPercent,
        paybackYears,
        candidate: candidate
            ? {
                  newPv: toNumber(candidate.new_pv_capacity_kw, 0),
                  newEss: toNumber(candidate.new_storage_capacity_kwh, 0),
                  annualNetCashflow: toNumber(
                      candidate.annual_net_cashflow,
                      0
                  ),
              }
            : null,
    };
}

export function formatNumber(value, fractionDigits = 2) {
    if (value === null || value === undefined || value === "") return "--";
    const num = Number(value);
    if (!Number.isFinite(num)) return "--";
    return num.toFixed(fractionDigits);
}

export function formatCurrency(value) {
    if (value === null || value === undefined || value === "") return "--";
    const num = Number(value);
    if (!Number.isFinite(num)) return "--";
    if (Math.abs(num) >= 10000) {
        return (num / 10000).toFixed(2) + " 万";
    }
    return num.toFixed(2);
}

export function getPeakDemandText(value) {
    if (value === null || value === undefined || value === "") return "--";
    const num = Number(value);
    if (!Number.isFinite(num)) return "--";
    if (Math.abs(num) < 3) {
        return "维持原有水平";
    }
    if (num > 0) {
        return `增加 ${Math.abs(num).toFixed(2)}%`;
    }
    return `降低 ${Math.abs(num).toFixed(2)}%`;
}

export function getPeakDemandClass(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || Math.abs(num) < 3) return "peak-stable";
    return num > 0 ? "peak-increase" : "peak-decrease";
}

export function getPeakDemandIcon(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || Math.abs(num) < 3) return "bi bi-dash-circle";
    return num > 0 ? "bi bi-arrow-up-circle" : "bi bi-arrow-down-circle";
}
