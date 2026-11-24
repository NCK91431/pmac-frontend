/* 历史测算记录：演示数据（仅前端展示，后续替换为 GET /api/microgrid/simulation 列表接口） */

/* 以任务 id 为种子的确定性伪随机，保证刷新页面数据不变 */
function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

const fmt = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/* 生成某日字符串 */
function dateStr(base, offset) {
    const d = new Date(base);
    d.setDate(d.getDate() + offset);
    const p = (v) => String(v).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/* 按记录生成符合算法契约 schema 1.0.0 的演示报告 */
function buildMockReport(record) {
    const rand = seededRandom(record.id * 97 + 11);
    const days = record.days;
    const daily = [];
    let sumIncrement = 0;
    let positiveDays = 0;
    for (let i = 0; i < days; i++) {
        const charge = fmt(record.powerKw * (1.6 + rand() * 0.8), 1);
        const discharge = fmt(charge * 0.86, 1);
        const inc = fmt(discharge * (0.35 + rand() * 0.3) - 60);
        if (inc > 0) positiveDays += 1;
        const actualUser = fmt(discharge * 0.42);
        const actualSeller = fmt(charge * -0.05);
        daily.push({
            Date: dateStr(record.startDate, i),
            ActualUserRevenueYuan: actualUser,
            OptimizedUserRevenueYuan: fmt(actualUser + inc * 0.82),
            UserIncrementYuan: fmt(inc * 0.82),
            ActualSellerRevenueYuan: actualSeller,
            OptimizedSellerRevenueYuan: fmt(actualSeller + inc * 0.18),
            SellerIncrementYuan: fmt(inc * 0.18),
            ActualTotalRevenueYuan: fmt(actualUser + actualSeller),
            OptimizedTotalRevenueYuan: fmt(actualUser + actualSeller + inc),
            IncrementalRevenueYuan: inc,
            ChargeKWh: charge,
            DischargeKWh: discharge,
            StartSOC: 0,
            EndSOC: fmt(rand() * 0.2),
            SolverStatus: "OPTIMAL",
            SolverGap: fmt(rand() * 0.004, 4),
        });
        sumIncrement += inc;
    }
    sumIncrement = fmt(sumIncrement);
    const userInc = fmt(sumIncrement * 0.82);
    const sellerInc = fmt(sumIncrement - userInc);
    return {
        schema_version: "1.0.0",
        name: record.name,
        request_id: record.id,
        model_version: "no-pv-scip-1.0.0",
        period: {
            start: dateStr(record.startDate, 0),
            end: dateStr(record.startDate, days - 1),
            days,
            timezone: "Asia/Shanghai",
        },
        metrics: {
            increment_yuan: sumIncrement,
            daily_increment_yuan: fmt(sumIncrement / days),
            increment_yuan_per_kwh_day: fmt(sumIncrement / days / record.energyKwh, 4),
            positive_increment_days: positiveDays,
            validated: true,
            energy_kwh: record.energyKwh,
        },
        revenue_rows: [
            { category: "user", actual_yuan: fmt(sumIncrement * 2.2), optimized_yuan: fmt(sumIncrement * 2.2 + userInc), increment_yuan: userInc, increment_yuan_per_kwh_day: fmt(userInc / days / record.energyKwh, 4) },
            { category: "seller", actual_yuan: fmt(sumIncrement * -0.3), optimized_yuan: fmt(sumIncrement * -0.3 + sellerInc), increment_yuan: sellerInc, increment_yuan_per_kwh_day: fmt(sellerInc / days / record.energyKwh, 4) },
            { category: "total", actual_yuan: fmt(sumIncrement * 1.9), optimized_yuan: fmt(sumIncrement * 1.9 + sumIncrement), increment_yuan: sumIncrement, increment_yuan_per_kwh_day: fmt(sumIncrement / days / record.energyKwh, 4) },
        ],
        issues: ["部分时段负荷为负值，已按约定保留原始负值负荷点参与测算。"],
        data_quality: [
            { stream: "load", name: "市电总", observed: days * 96, interpolated: days * 2, nominal_step_minutes: 15, max_missing_minutes: 30, negative_load_points: days, min_load_kw: fmt(-record.powerKw * 0.05), balance_error_kw: fmt(rand() * 2) },
        ],
        daily,
        formula_notes: {
            reference: "以现场实际用电曲线作为比较基准",
            increment: "增量 = 优化后收益 − 现场实际收益",
            report_currency: "CNY",
        },
        validation_checks: {
            power_balance: true, soc_flow: true, soc_continuity: true, soc_bounds: true,
            battery_power_limit: true, charge_discharge_exclusive: true, grid_limit: true,
            no_battery_export: true, revenue_reconciliation: true,
        },
        solver_quality: {
            name: "SCIP", version: "9.0.0", target_gap: 0.005,
            max_actual_gap: 0.004, elapsed_seconds: fmt(0.6 + rand(), 2), limited_days: 0,
        },
        config: {
            power_kw: record.powerKw, energy_kwh: record.energyKwh, grid_limit_kw: record.gridLimitKw,
            efficiency: 0.88, initial_soc: 0, soc_min: 0, soc_max: 1, user_flat: 0.56,
            limit_mode: "charging", allow_pooling: true, daily_terminal: false,
        },
        artifacts: [],
    };
}

/* 8 条演示记录：5 成功、1 测算中、2 失败 */
export const historyRecords = [
    { id: 101, name: "东莞寮步建新路充电站", status: "success", createdAt: "2026-11-03 15:40:08", days: 20, startDate: "2026-10-01", powerKw: 1300, energyKwh: 2610, gridLimitKw: 1800, durationSeconds: 42 },
    { id: 100, name: "广州番禺智造园A区", status: "success", createdAt: "2026-10-28 10:12:33", days: 30, powerKw: 2000, energyKwh: 4300, gridLimitKw: 2500, durationSeconds: 55 },
    { id: 99, name: "佛山顺德物流园", status: "failed", createdAt: "2026-10-25 09:03:17", days: 15, powerKw: 800, energyKwh: 1720, gridLimitKw: 1200, failReason: "负荷数据 ZIP 内存在连续 2 天空白，超过可插值范围（SOURCE_DATA_INSUFFICIENT）" },
    { id: 98, name: "珠海金湾冷链仓储中心", status: "success", createdAt: "2026-10-20 16:45:52", days: 22, powerKw: 1500, energyKwh: 3225, gridLimitKw: 2000, durationSeconds: 48 },
    { id: 97, name: "深圳龙岗电子厂一期", status: "success", createdAt: "2026-10-15 11:26:04", days: 30, powerKw: 2500, energyKwh: 5375, gridLimitKw: 3200, durationSeconds: 63 },
    { id: 96, name: "中山火炬高新区商业综合体", status: "failed", createdAt: "2026-10-11 14:19:40", days: 18, powerKw: 1000, energyKwh: 2150, gridLimitKw: 1500, failReason: "电费单图片与负荷数据主体不一致（NAME_MISMATCH）" },
    { id: 95, name: "惠州仲恺数据中心", status: "success", createdAt: "2026-10-08 08:57:26", days: 30, powerKw: 3000, energyKwh: 6450, gridLimitKw: 4000, durationSeconds: 71 },
    { id: 94, name: "江门蓬江食品加工厂", status: "running", createdAt: "2026-11-04 09:31:12", days: 25, powerKw: 1200, energyKwh: 2580, gridLimitKw: 1600 },
];

/* 详情查询：成功记录返回报告，失败返回失败原因，测算中返回 null */
export function getHistoryDetail(id) {
    const record = historyRecords.find((item) => item.id === Number(id));
    if (!record) return null;
    return {
        ...record,
        report: record.status === "success" ? buildMockReport(record) : null,
    };
}
