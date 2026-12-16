<template>
    <div class="margin-result">
        <div class="head">
            <div class="head-title">
                <b>全年毛利测算</b>
                <span class="pill">{{ customerCount }} 家客户</span>
            </div>
            <span class="pill soft">年度口径 · 全年 12 个月</span>
        </div>
        <div class="desc">经营视角（零售卖电收入 − 购电成本），按年度口径测算，单月视图不改变年度结论。</div>

        <div class="hero">
            <div class="kpi main">
                <div class="kpi-t">全年毛利</div>
                <div class="kpi-v">{{ yuan(annual.gross) }}<small>元</small></div>
            </div>
            <div class="kpi good">
                <div class="kpi-t">毛利率</div>
                <div class="kpi-v">{{ pct(annual.rate, 1) }}</div>
            </div>
            <div class="kpi">
                <div class="kpi-t">单位毛利</div>
                <div class="kpi-v">{{ price(annual.unit) }}<small>元/MWh</small></div>
            </div>
        </div>

        <div class="formula">
            毛利 = 零售收入 − 购电成本 = {{ yuan(annual.income) }} − {{ yuan(annual.cost) }} =
            <b>{{ yuan(annual.gross) }} 元</b>；毛利率 = {{ pct(annual.rate, 1) }}；单位毛利 =
            {{ price(annual.unit) }} 元/MWh
        </div>

        <div class="income-cost">
            <div class="card">
                <div class="card-h"><span class="dot" />全年零售收入</div>
                <div class="card-v">{{ yuan(annual.income) }}<small>元</small></div>
            </div>
            <div class="card">
                <div class="card-h"><span class="dot teal" />全年购电成本</div>
                <div class="card-v">{{ yuan(annual.cost) }}<small>元</small></div>
            </div>
        </div>

        <div class="sign-strip">
            <div class="sign-item">
                <span>纳入测算</span>
                <b>{{ signStats.total }}</b><i>家</i>
            </div>
            <div class="sign-item">
                <span>固定标准平价 / 固定竞价配置 / 自动择优</span>
                <b>{{ signStats.fixedStd }} / {{ signStats.fixedBid }} / {{ signStats.auto }}</b><i>家</i>
            </div>
            <div class="sign-item">
                <span>实际采用标准平价 / 竞价配置</span>
                <b>{{ signStats.actualStd }} / {{ signStats.actualBid }}</b><i>家</i>
            </div>
            <div class="sign-item">
                <span>按电量：标准平价 / 竞价配置</span>
                <b>{{ pct(signStats.stdShare, 1) }} / {{ pct(signStats.bidShare, 1) }}</b>
            </div>
        </div>

        <div class="section-head"><b>逐月毛利</b><span class="pill">年度总账逐月拆分</span></div>

        <el-table
            :data="monthlyTable"
            size="small"
            class="result-table"
            :row-class-name="rowClass"
            empty-text="暂无毛利数据"
        >
            <el-table-column label="月份" min-width="100">
                <template #default="{ row }">
                    <span>{{ row.monthLabel }}</span>
                    <el-tag v-if="row.extrapolated" size="small" type="warning" effect="light" class="extrap-tag">
                        外推
                    </el-tag>
                </template>
            </el-table-column>
            <el-table-column label="当月用电 (MWh)" align="right" min-width="118">
                <template #default="{ row }">{{ qty(row.q) }}</template>
            </el-table-column>
            <el-table-column label="零售收入 (万元)" align="right" min-width="120">
                <template #default="{ row }">{{ wan(row.income) }}</template>
            </el-table-column>
            <el-table-column label="购电成本 (万元)" align="right" min-width="120">
                <template #default="{ row }">{{ wan(row.cost) }}</template>
            </el-table-column>
            <el-table-column label="毛利 (万元)" align="right" min-width="112">
                <template #default="{ row }">
                    <span :class="{ neg: Number(row.gross) < 0 }">{{ wan(row.gross) }}</span>
                </template>
            </el-table-column>
            <el-table-column label="毛利率" align="right" min-width="92">
                <template #default="{ row }">{{ pct(row.rate, 1) }}</template>
            </el-table-column>
            <el-table-column label="单位毛利 (元/MWh)" align="right" min-width="132">
                <template #default="{ row }">{{ price(row.unit) }}</template>
            </el-table-column>
        </el-table>

        <el-collapse class="rules">
            <el-collapse-item title="毛利测算口径与签约模式" name="margin-rules">
                <div class="rule">
                    <p><b>① 毛利口径</b>：经营视角（零售卖电收入 − 购电成本），按年度口径测算，全年 12 个月，单月视图不改变年度结论。</p>
                    <p><b>② 零售收入</b>：按客户年度实际采用模式（固定标准平价 / 固定竞价配置 / 自动择优）取对应年度收入（含峰谷净调节与逐月封顶返还）；月度表按各月实际发生额汇总。</p>
                    <p><b>③ 购电成本</b>：与成本测算页完全同口径（年度双边 + 年度集中 + 月度集中 + 日前现货 + 分摊费用），成本侧电量系数与收入侧同步缩放。</p>
                    <p><b>④ 签约模式统计</b>：按配置组「固定标准平价 / 固定竞价配置 / 自动择优」口径统计家数；实际采用按各客户年度 max(标平, 竞价) 结果统计。</p>
                    <p><b>⑤ 已知近似</b>：月度表为年度总账的逐月拆分；封顶返还按逐月判断后合计，峰谷净额在封顶之后单独叠加；购电成本已含月度分摊及返还电价，整体不含输配电费、政府性基金及附加。</p>
                </div>
            </el-collapse-item>
        </el-collapse>

        <div class="section-head"><b>分客户毛利</b><span class="pill">{{ customerRows.length }} 家</span></div>

        <el-table
            :data="customerTable"
            size="small"
            class="result-table"
            :row-class-name="rowClass"
            empty-text="暂无分客户毛利数据"
        >
            <el-table-column label="客户" min-width="180" fixed>
                <template #default="{ row }">{{ row.customerName }}</template>
            </el-table-column>
            <el-table-column label="签约模式" min-width="168">
                <template #default="{ row }">{{ row.planLabel }}</template>
            </el-table-column>
            <el-table-column label="全年电量 (MWh)" align="right" min-width="120">
                <template #default="{ row }">{{ qty(row.q) }}</template>
            </el-table-column>
            <el-table-column label="零售收入 (万元)" align="right" min-width="120">
                <template #default="{ row }">{{ wan(row.income) }}</template>
            </el-table-column>
            <el-table-column label="购电成本 (万元)" align="right" min-width="120">
                <template #default="{ row }">{{ wan(row.cost) }}</template>
            </el-table-column>
            <el-table-column label="毛利 (万元)" align="right" min-width="112">
                <template #default="{ row }">
                    <span :class="{ neg: Number(row.gross) < 0 }">{{ wan(row.gross) }}</span>
                </template>
            </el-table-column>
            <el-table-column label="毛利率" align="right" min-width="92">
                <template #default="{ row }">{{ pct(row.rate, 1) }}</template>
            </el-table-column>
            <el-table-column label="单位毛利 (元/MWh)" align="right" min-width="132">
                <template #default="{ row }">{{ price(row.unit) }}</template>
            </el-table-column>
        </el-table>

        <MarginCurveChart :data="data" :period="period" />

        <div class="note">
            说明：毛利 = 零售收入（含峰谷调节、逐月封顶返还）− 购电成本（年度双边 + 年度集中 + 月度集中 + 日前现货 + 分摊费用）；成本侧电量系数与收入侧同步缩放，毛利率不变。整体不含输配电费、政府性基金及附加，结果仅供参考。
        </div>
    </div>
</template>

<script setup>
import { computed } from "vue";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import { price, qty, wan, yuan, pct, monthLabel } from "../resultFormat";
import MarginCurveChart from "./MarginCurveChart.vue";

const props = defineProps({
    data: { type: Object, required: true },
    period: { type: Object, required: true },
});

const store = useSigningGuidanceStore();

const customerCount = computed(() =>
    props.data.results.reduce((total, item) => total + (item.members?.length || 0), 0)
);

const annual = computed(() => {
    let income = 0;
    let cost = 0;
    let q = 0;
    props.data.results.forEach((group) => {
        income += Number(group.margin?.year?.income) || 0;
        cost += Number(group.margin?.year?.cost) || 0;
        q += Number(group.margin?.year?.q) || 0;
    });
    const gross = income - cost;
    return {
        income,
        cost,
        q,
        gross,
        rate: income ? (gross / income) * 100 : 0,
        unit: q ? gross / q : 0,
    };
});

const signStats = computed(() => {
    let total = 0;
    let fixedStd = 0;
    let fixedBid = 0;
    let auto = 0;
    let actualStd = 0;
    let actualBid = 0;
    let q = 0;
    let qStd = 0;
    props.data.results.forEach((group) => {
        const groupPlan = group.config?.plan || "follow";
        (group.clientYears || []).forEach((year) => {
            const plan = group.config?.customerPlans?.[year.customerId] || groupPlan;
            total += 1;
            if (plan === "std") fixedStd += 1;
            else if (plan === "bid") fixedBid += 1;
            else auto += 1;
            const qtyValue = Number(year.q) || 0;
            q += qtyValue;
            if (year.plan === "std") {
                actualStd += 1;
                qStd += qtyValue;
            } else {
                actualBid += 1;
            }
        });
    });
    return {
        total,
        fixedStd,
        fixedBid,
        auto,
        actualStd,
        actualBid,
        stdShare: q ? (qStd / q) * 100 : 0,
        bidShare: q ? ((q - qStd) / q) * 100 : 0,
    };
});

const planInfoMap = computed(() => {
    const map = new Map();
    props.data.results.forEach((group) => {
        const groupPlan = group.config?.plan || "follow";
        (group.clientYears || []).forEach((year) => {
            map.set(year.customerId, {
                plan: group.config?.customerPlans?.[year.customerId] || groupPlan,
                actual: year.plan,
            });
        });
    });
    return map;
});

function planLabel(customerId) {
    const info = planInfoMap.value.get(customerId);
    if (!info) return "—";
    if (info.plan === "std") return "固定标准平价";
    if (info.plan === "bid") return "固定竞价配置";
    return `自动择优 → ${info.actual === "std" ? "标准平价" : "竞价配置"}`;
}

const customerRows = computed(() =>
    props.data.results.flatMap((group) =>
        (group.margin?.rows || []).map((row) => ({
            ...row,
            planLabel: planLabel(row.customerId),
        }))
    )
);

const customerTable = computed(() => {
    if (!customerRows.value.length) return [];
    return [
        ...customerRows.value,
        {
            customerName: "合计",
            planLabel: "—",
            q: annual.value.q,
            income: annual.value.income,
            cost: annual.value.cost,
            gross: annual.value.gross,
            rate: annual.value.rate,
            unit: annual.value.unit,
            isTotal: true,
        },
    ];
});

const monthlyRows = computed(() => {
    const map = new Map();
    props.data.results.forEach((group) => {
        (group.marginMonths || []).forEach((row) => {
            let item = map.get(row.month);
            if (!item) {
                item = { month: Number(row.month), q: 0, income: 0, cost: 0, gross: 0, extrapolated: false };
                map.set(row.month, item);
            }
            item.q += Number(row.q) || 0;
            item.income += Number(row.income) || 0;
            item.cost += Number(row.cost) || 0;
            item.gross += Number(row.gross) || 0;
            item.extrapolated = item.extrapolated || Boolean(row.extrapolated);
        });
    });
    return [...map.values()]
        .sort((a, b) => a.month - b.month)
        .map((item) => ({
            ...item,
            monthLabel: monthLabel(store.year, item.month),
            rate: item.income ? (item.gross / item.income) * 100 : 0,
            unit: item.q ? item.gross / item.q : 0,
            isTotal: false,
        }));
});

const monthlyTable = computed(() => {
    const rows = monthlyRows.value;
    if (!rows.length) return [];
    return [
        ...rows,
        {
            monthLabel: "合计",
            q: annual.value.q,
            income: annual.value.income,
            cost: annual.value.cost,
            gross: annual.value.gross,
            rate: annual.value.rate,
            unit: annual.value.unit,
            extrapolated: false,
            isTotal: true,
        },
    ];
});

const rowClass = ({ row }) => (row.isTotal ? "total-row" : "");
</script>

<style scoped>
.head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 14px;
}
.head-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 14px;
    color: #1f2937;
}
.pill {
    padding: 1px 8px;
    border-radius: 999px;
    background: #eef4ff;
    color: #1d4ed8;
    font-size: 11px;
    font-weight: 600;
}
.pill.soft {
    background: #f1f5f9;
    color: #475569;
}
.desc {
    margin-top: 6px;
    font-size: 11.5px;
    color: #8b95a5;
}
.hero {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
    margin-top: 12px;
}
.kpi {
    border: 1px solid #e6edf6;
    border-radius: 10px;
    padding: 12px 14px;
    background: linear-gradient(180deg, #fcfdff, #f8fafd);
}
.kpi.main {
    background: linear-gradient(180deg, #eefaf4, #e2f5ec);
    border-color: #bfe6d4;
}
.kpi.main .kpi-v {
    color: #047857;
}
.kpi.good .kpi-v {
    color: #0f766e;
}
.kpi-t {
    font-size: 11.5px;
    color: #6b7280;
}
.kpi-v {
    margin-top: 6px;
    font-size: 22px;
    font-weight: 700;
    letter-spacing: 0.3px;
    color: #1f2937;
}
.kpi-v small {
    margin-left: 4px;
    font-size: 11.5px;
    font-weight: 500;
    color: #8b95a5;
}
.formula {
    margin-top: 12px;
    padding: 9px 12px;
    border: 1px solid #cfe9dc;
    border-radius: 8px;
    background: #f2fbf7;
    font-size: 11.5px;
    line-height: 1.6;
    color: #047857;
}
.income-cost {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    margin-top: 12px;
}
.card {
    border: 1px solid #e6edf6;
    border-radius: 10px;
    padding: 10px 14px;
    background: #fbfcfe;
}
.card-h {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    font-weight: 650;
    color: #1f2937;
}
.card-v {
    margin-top: 4px;
    font-size: 19px;
    font-weight: 700;
    color: #1f2937;
}
.card-v small {
    margin-left: 4px;
    font-size: 11px;
    font-weight: 500;
    color: #8b95a5;
}
.dot {
    width: 3px;
    height: 13px;
    border-radius: 2px;
    background: #2563eb;
}
.dot.teal {
    background: #0f766e;
}
.sign-strip {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 10px;
    margin-top: 12px;
    padding: 10px 12px;
    border: 1px solid #e6edf6;
    border-radius: 10px;
    background: #fbfcfe;
}
.sign-item span {
    display: block;
    font-size: 10.5px;
    color: #6b7280;
    line-height: 1.4;
}
.sign-item b {
    font-size: 15px;
    font-weight: 700;
    color: #1f2937;
}
.sign-item i {
    margin-left: 3px;
    font-style: normal;
    font-size: 10.5px;
    color: #8b95a5;
}
.section-head {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-top: 16px;
    font-size: 13px;
    color: #1f2937;
}
.result-table {
    margin-top: 10px;
    --el-table-header-bg-color: #f7f9fc;
    --el-table-header-text-color: #5b6675;
    --el-table-row-hover-bg-color: #f8fbff;
    --el-table-border-color: #eef2f7;
    --el-table-text-color: #374151;
    font-size: 12px;
}
.extrap-tag {
    margin-left: 6px;
}
.neg {
    color: #dc2626;
}
.rules {
    margin-top: 14px;
    border-top: 1px solid #eef2f7;
    border-bottom: 1px solid #eef2f7;
}
.rule {
    font-size: 12px;
    line-height: 1.75;
    color: #4b5563;
}
.rule p {
    margin: 0 0 6px;
}
.rule b {
    color: #1f2937;
}
.note {
    margin-top: 12px;
    padding: 9px 12px;
    border: 1px solid #e6edf6;
    border-radius: 8px;
    background: #fbfcfe;
    font-size: 11.5px;
    line-height: 1.7;
    color: #5b6675;
}
:deep(.total-row td) {
    font-weight: 700;
    background: #f7f9fc;
    color: #1f2937;
}
@media (max-width: 1100px) {
    .sign-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
