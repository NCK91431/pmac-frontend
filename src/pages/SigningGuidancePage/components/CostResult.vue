<template>
    <div class="cost-result">
        <div class="head">
            <div class="head-title">
                <b>全年购电成本</b>
                <span class="pill">累计口径 · 全年 12 个月</span>
            </div>
            <span class="basis" :class="dailyBasis ? 'ok' : 'warn'">
                {{
                    dailyBasis
                        ? "成本口径：官方 BIL/CENT 逐日分摊"
                        : "成本口径：月度典型曲线兜底（逐日系数缺失或剩余贴近）"
                }}
            </span>
        </div>

        <div class="hero">
            <div class="kpi main">
                <div class="kpi-t">全年购电成本合计</div>
                <div class="kpi-v">{{ yuan(costTotals.cost) }}<small>元</small></div>
                <div class="kpi-sub">双边 + 年集 + 月集 + 现货 + 分摊</div>
            </div>
            <div class="kpi">
                <div class="kpi-t">综合购电单价</div>
                <div class="kpi-v">{{ price(costTotals.unitCost) }}<small>元/MWh</small></div>
                <div class="kpi-sub">= 购电成本 / 全年用电量</div>
            </div>
            <div class="kpi">
                <div class="kpi-t">全年用电量</div>
                <div class="kpi-v">{{ qty(costTotals.q) }}<small>MWh</small></div>
                <div class="kpi-sub">{{ period.mode === "year" ? "12 个月累计" : `${period.month} 月口径` }}</div>
            </div>
        </div>

        <div class="split-row">
            <div class="split">
                <span>年度双边</span>
                <b>{{ yuan(costTotals.bilCost) }}</b><i>元</i>
                <em>{{ pct(share(costTotals.bilCost)) }}</em>
            </div>
            <div class="split">
                <span>年度集中</span>
                <b>{{ yuan(costTotals.centCost) }}</b><i>元</i>
                <em>{{ pct(share(costTotals.centCost)) }}</em>
            </div>
            <div class="split">
                <span>月度集中</span>
                <b>{{ yuan(costTotals.monthCentCost) }}</b><i>元</i>
                <em>{{ pct(share(costTotals.monthCentCost)) }}</em>
            </div>
            <div class="split">
                <span>日前现货</span>
                <b>{{ yuan(costTotals.spotCost) }}</b><i>元</i>
                <em>{{ pct(share(costTotals.spotCost)) }}</em>
            </div>
            <div class="split">
                <span>分摊费用</span>
                <b>{{ yuan(costTotals.allocCost) }}</b><i>元</i>
                <em>{{ pct(share(costTotals.allocCost)) }}</em>
            </div>
        </div>

        <div class="assume">
            <b>口径：</b>
            年度覆盖率 {{ pct(costConfig.covAnnual) }} · 月度覆盖率 {{ pct(costConfig.covMonth) }} · 年度双边占比
            {{ pct(costConfig.bilShare) }} · 年度集中占比
            {{ pct(Math.max(0, Number(costConfig.covAnnual || 0) - Number(costConfig.bilShare || 0))) }} ·
            年度双边价 {{ price(costConfig.priceBil) }} 元/MWh · 年度集中价 {{ price(costConfig.priceCent) }} 元/MWh ·
            灵活价格电量比例 {{ pct(costConfig.flexRatio) }} · 固定价部分按参数配置上下限截断 ·
            月度集中价取当月市场月度价 · 日前现货按当月逐日分时价结算 ·
            月度分摊及返还电价按参数配置计入分摊费用。
        </div>

        <el-alert
            v-if="overLimitMonths.length"
            type="warning"
            show-icon
            :closable="false"
            class="limit-alert"
            :title="`双边分月占比超过 40%：${overLimitMonths.join('、')}（仅提示，不自动修改电量）`"
        />

        <div class="section-head">
            <b>逐月购电成本明细</b>
            <span class="pill">{{ period.mode === "year" ? "全年" : "单月" }}</span>
        </div>

        <el-table
            :data="monthlyTable"
            size="small"
            class="result-table"
            :row-class-name="rowClass"
            empty-text="暂无成本数据"
        >
            <el-table-column label="月份" min-width="92" fixed>
                <template #default="{ row }">
                    <span>{{ row.monthLabel }}</span>
                    <el-tag v-if="row.extrapolated" size="small" type="warning" effect="light" class="extrap-tag">
                        外推
                    </el-tag>
                </template>
            </el-table-column>
            <el-table-column label="当月用电 (MWh)" align="right" min-width="108">
                <template #default="{ row }">{{ qty(row.q) }}</template>
            </el-table-column>
            <el-table-column label="年度双边" align="center">
                <el-table-column label="电量 (MWh)" align="right" min-width="100">
                    <template #default="{ row }">{{ qty(row.bilQ) }}</template>
                </el-table-column>
                <el-table-column label="价 (元/MWh)" align="right" min-width="100">
                    <template #default="{ row }">{{ price(row.bilPrice) }}</template>
                </el-table-column>
                <el-table-column label="成本 (万元)" align="right" min-width="100">
                    <template #default="{ row }">{{ wan(row.bilCost) }}</template>
                </el-table-column>
            </el-table-column>
            <el-table-column label="年度集中" align="center">
                <el-table-column label="电量 (MWh)" align="right" min-width="100">
                    <template #default="{ row }">{{ qty(row.centQ) }}</template>
                </el-table-column>
                <el-table-column label="价 (元/MWh)" align="right" min-width="100">
                    <template #default="{ row }">{{ price(row.centPrice) }}</template>
                </el-table-column>
                <el-table-column label="成本 (万元)" align="right" min-width="100">
                    <template #default="{ row }">{{ wan(row.centCost) }}</template>
                </el-table-column>
            </el-table-column>
            <el-table-column label="月度集中（典型曲线）" align="center">
                <el-table-column label="电量 (MWh)" align="right" min-width="100">
                    <template #default="{ row }">{{ qty(row.monthCentQ) }}</template>
                </el-table-column>
                <el-table-column label="价 (元/MWh)" align="right" min-width="100">
                    <template #default="{ row }">{{ price(row.monthCentPrice) }}</template>
                </el-table-column>
                <el-table-column label="成本 (万元)" align="right" min-width="100">
                    <template #default="{ row }">{{ wan(row.monthCentCost) }}</template>
                </el-table-column>
            </el-table-column>
            <el-table-column label="日前现货" align="center">
                <el-table-column label="电量 (MWh)" align="right" min-width="100">
                    <template #default="{ row }">{{ qty(row.spotQ) }}</template>
                </el-table-column>
                <el-table-column label="成本 (万元)" align="right" min-width="100">
                    <template #default="{ row }">{{ wan(row.spotCost) }}</template>
                </el-table-column>
            </el-table-column>
            <el-table-column label="分摊费用 (万元)" align="right" min-width="112">
                <template #default="{ row }">{{ wan(row.allocCost) }}</template>
            </el-table-column>
            <el-table-column label="购电成本 (万元)" align="right" min-width="112">
                <template #default="{ row }">{{ wan(row.cost) }}</template>
            </el-table-column>
            <el-table-column label="单价 (元/MWh)" align="right" min-width="112">
                <template #default="{ row }">{{ price(row.unitCost) }}</template>
            </el-table-column>
        </el-table>

        <div class="note">
            现货电量为负表示实际用电低于合约总量、多余合约电量按日前价回售冲减成本；单价 = 当月购电成本 ÷ 当月用电量。
            年度双边 / 年度集中的「价」为逐月有效价 = 固定价部分（按参数配置上下限截断）×（1 − 灵活价格电量比例）+ 当月月度集中（典型曲线）均价 × 灵活价格电量比例。
        </div>

        <div class="section-head">
            <b>分客户全年成本</b>
            <span class="pill">{{ customerRows.length }} 家</span>
        </div>

        <el-table
            :data="customerTable"
            size="small"
            class="result-table"
            :row-class-name="rowClass"
            empty-text="暂无分客户成本数据"
        >
            <el-table-column label="客户" min-width="180" fixed>
                <template #default="{ row }">{{ row.customerName }}</template>
            </el-table-column>
            <el-table-column label="客户代码" min-width="110">
                <template #default="{ row }">{{ row.customerCode || "—" }}</template>
            </el-table-column>
            <el-table-column label="全年电量 (MWh)" align="right" min-width="120">
                <template #default="{ row }">{{ qty(row.q) }}</template>
            </el-table-column>
            <el-table-column label="双边成本 (万元)" align="right" min-width="116">
                <template #default="{ row }">{{ wan(row.bilCost) }}</template>
            </el-table-column>
            <el-table-column label="年集成本 (万元)" align="right" min-width="116">
                <template #default="{ row }">{{ wan(row.centCost) }}</template>
            </el-table-column>
            <el-table-column label="月集成本 (万元)" align="right" min-width="116">
                <template #default="{ row }">{{ wan(row.monthCentCost) }}</template>
            </el-table-column>
            <el-table-column label="现货成本 (万元)" align="right" min-width="116">
                <template #default="{ row }">{{ wan(row.spotCost) }}</template>
            </el-table-column>
            <el-table-column label="分摊费用 (万元)" align="right" min-width="116">
                <template #default="{ row }">{{ wan(row.allocCost) }}</template>
            </el-table-column>
            <el-table-column label="购电成本 (万元)" align="right" min-width="120">
                <template #default="{ row }">{{ wan(row.cost) }}</template>
            </el-table-column>
            <el-table-column label="单价 (元/MWh)" align="right" min-width="112">
                <template #default="{ row }">{{ price(row.unitCost) }}</template>
            </el-table-column>
        </el-table>

        <el-collapse class="rules">
            <el-collapse-item title="规则细则与测算口径" name="rules">
                <div class="rule">
                    <p><b>① 三个合约品种</b>：年度双边（BIL，可选「统调曲线」「市场用户自定义贴近曲线」「剩余贴近」三种分解方式）、年度集中（CENT，按市场统一出清）、月度集中（MKT，月度集中竞价，仅在部分月份开展）与日前现货（逐日 24 点，按当月逐日分时价结算）。</p>
                    <p><b>② 分解曲线</b>：年度双边按 BIL_RATIO_DAILY 逐日 24 点占全年比例分解；年度集中按 MKT_RATIO_DAILY 分解；月度集中按当月典型曲线（MKT_MONTH 归一化到和为 1）分解。交易顺序为年度双边 → 年度集中 → 月度集中 → 日前现货，现货只承担剩余偏差电量。</p>
                    <p><b>③ 结算参考点</b>：年度双边按年度双边价、年度集中按年度集中价（均为固定价部分，测算时按参数配置的年度固定价上下限截断）、月度集中按当月市场月度价（curve）、现货偏差按当月逐日 24 点日前价结算。</p>
                    <p><b>④ 价格机制与年度价近似</b>：按 {{ store.targetYear }} 年通知，年度双边/年度集中每份合约 25% 电量执行灵活价格机制，取月度集中竞争交易（典型曲线）均价；页面按配置的「灵活价格电量比例」逐月折算有效价。固定价部分受基准价上浮 20%、下浮 30% 形成的上下限约束（默认 544 / 317 元/MWh，参数页可调）。某月缺价时按外推口径补齐，页面标注「外推」。</p>
                    <p><b>⑤ 电量约束</b>：年度双边 / 年度集中电量均相对客户年度总用电量，年度双边占比上限 40%；年度合约覆盖率 = 年度双边占比 + 年度集中竞争占比。月度集中 = 当月电量 × 月度覆盖率；剩余为现货偏差。各月双边电量占当月用电量不得超过 40%（细则 8.1(6)），超限仅提示，不自动修改电量。</p>
                    <p><b>⑥ 核心公式</b>：</p>
                    <ul>
                        <li>年度双边全年电量 = 全年电量 × 年度双边占比</li>
                        <li>年度集中全年电量 = 全年电量 × 年度集中占比</li>
                        <li>年度集中占比 = 年度合约覆盖率 − 年度双边占比</li>
                        <li>月度集中电量 = 当月电量 × 月度覆盖率</li>
                        <li>逐日分摊：双边/年集按官方逐日比例曲线分解，月度集中按当月典型曲线 × 当日用电占比分解</li>
                        <li>现货偏差电量 = 当日用电 − (双边 + 年集 + 月集)</li>
                        <li>购电成本 = 双边成本 + 年集成本 + 月集成本 + 现货成本 + 分摊费用</li>
                        <li>分摊费用 = 当月分摊及返还电价 × 当月用电量（电价取自参数配置页）</li>
                    </ul>
                    <p>说明：① 以上为「未含输配电费、政府性基金及附加」的电能量采购口径，已含售电成本侧月度分摊及返还电价；② 各客户按自身曲线分别测算后合计，现货为负表示合约电量多余回售；③ 不纳入月度集中 24 小时分时段品种。</p>
                </div>
            </el-collapse-item>
        </el-collapse>

        <div class="note">
            说明：购电成本按「年度双边 + 年度集中 + 月度集中 + 日前现货 + 分摊费用」五项拆分；现货成本为逐日偏差电量 × 当日分时日前价；各客户按自身曲线分别测算后合计。现货为负表示合约电量多余回售、冲减成本。整体不含输配电费、政府性基金及附加。
        </div>
    </div>
</template>

<script setup>
import { computed } from "vue";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import { price, qty, wan, yuan, pct, monthLabel } from "../resultFormat";

const props = defineProps({
    data: { type: Object, required: true },
    period: { type: Object, required: true },
});

const store = useSigningGuidanceStore();

const costConfig = computed(() => props.data.results[0]?.config?.cost || {});
const dailyBasis = computed(() => Boolean(props.data.results[0]?.annualCost?.dailyBasis));

const emptyTotals = () => ({
    q: 0,
    bilQ: 0,
    centQ: 0,
    monthCentQ: 0,
    spotQ: 0,
    bilCost: 0,
    centCost: 0,
    monthCentCost: 0,
    spotCost: 0,
    allocCost: 0,
    cost: 0,
});

// 全年分客户成本：一律按年度口径（不受单月视图影响）
const annualCustomerRows = computed(() => {
    const map = new Map();
    props.data.results.forEach((group) => {
        (group.cost?.allRows || []).forEach((row) => {
            const id = row.customerId;
            let item = map.get(id);
            if (!item) {
                item = {
                    customerId: id,
                    customerName: row.customerName,
                    customerCode: row.customerCode,
                    ...emptyTotals(),
                };
                map.set(id, item);
            }
            item.q += Number(row.q) || 0;
            item.bilQ += Number(row.bilQ) || 0;
            item.centQ += Number(row.centQ) || 0;
            item.monthCentQ += Number(row.monthCentQ) || 0;
            item.spotQ += Number(row.spotQ) || 0;
            item.bilCost += Number(row.bilCost) || 0;
            item.centCost += Number(row.centCost) || 0;
            item.monthCentCost += Number(row.monthCentCost) || 0;
            item.spotCost += Number(row.spotCost) || 0;
            item.allocCost += Number(row.allocCost) || 0;
            item.cost += Number(row.cost) || 0;
        });
    });
    return [...map.values()].map((item) => ({
        ...item,
        unitCost: item.q ? item.cost / item.q : 0,
    }));
});

const costTotals = computed(() => {
    const totals = emptyTotals();
    annualCustomerRows.value.forEach((item) => {
        totals.q += item.q;
        totals.bilQ += item.bilQ;
        totals.centQ += item.centQ;
        totals.monthCentQ += item.monthCentQ;
        totals.spotQ += item.spotQ;
        totals.bilCost += item.bilCost;
        totals.centCost += item.centCost;
        totals.monthCentCost += item.monthCentCost;
        totals.spotCost += item.spotCost;
        totals.allocCost += item.allocCost;
        totals.cost += item.cost;
    });
    totals.unitCost = totals.q ? totals.cost / totals.q : 0;
    return totals;
});

function share(value) {
    const cost = costTotals.value.cost;
    return cost ? ((Number(value) || 0) / cost) * 100 : 0;
}

const monthlyRows = computed(() => {
    const map = new Map();
    props.data.results.forEach((group) => {
        (group.cost?.rows || []).forEach((row) => {
            let item = map.get(row.month);
            if (!item) {
                item = { month: Number(row.month), ...emptyTotals(), extrapolated: false };
                map.set(row.month, item);
            }
            item.q += Number(row.q) || 0;
            item.bilQ += Number(row.bilQ) || 0;
            item.centQ += Number(row.centQ) || 0;
            item.monthCentQ += Number(row.monthCentQ) || 0;
            item.spotQ += Number(row.spotQ) || 0;
            item.bilCost += Number(row.bilCost) || 0;
            item.centCost += Number(row.centCost) || 0;
            item.monthCentCost += Number(row.monthCentCost) || 0;
            item.spotCost += Number(row.spotCost) || 0;
            item.allocCost += Number(row.allocCost) || 0;
            item.cost += Number(row.cost) || 0;
            item.extrapolated = item.extrapolated || Boolean(row.extrapolated);
        });
    });
    return [...map.values()]
        .sort((a, b) => a.month - b.month)
        .map((item) => ({
            ...item,
            monthLabel: monthLabel(store.year, item.month),
            bilPrice: item.bilQ ? item.bilCost / item.bilQ : 0,
            centPrice: item.centQ ? item.centCost / item.centQ : 0,
            monthCentPrice: item.monthCentQ ? item.monthCentCost / item.monthCentQ : 0,
            unitCost: item.q ? item.cost / item.q : 0,
            isTotal: false,
        }));
});

const monthlyTable = computed(() => {
    const rows = monthlyRows.value;
    if (props.period.mode !== "year" || !rows.length) return rows;
    const totals = emptyTotals();
    rows.forEach((row) => {
        Object.keys(totals).forEach((key) => {
            totals[key] += Number(row[key]) || 0;
        });
    });
    return [
        ...rows,
        {
            monthLabel: "合计",
            ...totals,
            bilPrice: totals.bilQ ? totals.bilCost / totals.bilQ : 0,
            centPrice: totals.centQ ? totals.centCost / totals.centQ : 0,
            monthCentPrice: totals.monthCentQ ? totals.monthCentCost / totals.monthCentQ : 0,
            unitCost: totals.q ? totals.cost / totals.q : 0,
            extrapolated: false,
            isTotal: true,
        },
    ];
});

const customerRows = computed(() => annualCustomerRows.value);

const customerTable = computed(() => {
    const rows = customerRows.value;
    if (!rows.length) return rows;
    const totals = costTotals.value;
    return [
        ...rows,
        {
            customerName: "合计",
            customerCode: "—",
            ...totals,
            isTotal: true,
        },
    ];
});

const overLimitMonths = computed(() =>
    monthlyRows.value
        .filter((row) => row.q > 0 && row.bilQ / row.q > 0.4)
        .map((row) => monthLabel(store.year, row.month))
);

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
.basis {
    padding: 2px 10px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 600;
}
.basis.ok {
    background: #ecfdf5;
    color: #047857;
}
.basis.warn {
    background: #fef3c7;
    color: #92400e;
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
    background: linear-gradient(180deg, #fff6ed, #ffefdf);
    border-color: #f6d9b8;
}
.kpi.main .kpi-v {
    color: #b45309;
}
.kpi-t {
    font-size: 11.5px;
    color: #6b7280;
    line-height: 1.4;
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
.kpi-sub {
    margin-top: 4px;
    font-size: 11px;
    color: #8b95a5;
}
.split-row {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 10px;
    margin-top: 12px;
}
.split {
    border: 1px solid #e6edf6;
    border-radius: 10px;
    padding: 10px 12px;
    background: #fbfcfe;
}
.split span {
    display: block;
    font-size: 11px;
    color: #6b7280;
}
.split b {
    font-size: 17px;
    font-weight: 700;
    color: #1f2937;
}
.split i {
    margin-left: 3px;
    font-style: normal;
    font-size: 10.5px;
    color: #8b95a5;
}
.split em {
    display: block;
    margin-top: 2px;
    font-style: normal;
    font-size: 11px;
    color: #b45309;
}
.assume {
    margin-top: 12px;
    padding: 9px 12px;
    border: 1px solid #f6e4c9;
    border-radius: 8px;
    background: #fff8ee;
    font-size: 11.5px;
    line-height: 1.6;
    color: #8a5a10;
}
.assume b {
    color: #b45309;
}
.limit-alert {
    margin-top: 10px;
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
.note {
    margin-top: 10px;
    padding: 9px 12px;
    border: 1px solid #e6edf6;
    border-radius: 8px;
    background: #fbfcfe;
    font-size: 11.5px;
    line-height: 1.7;
    color: #5b6675;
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
.rule ul {
    margin: 0 0 6px;
    padding-left: 18px;
}
.rule b {
    color: #1f2937;
}
:deep(.total-row td) {
    font-weight: 700;
    background: #f7f9fc;
    color: #1f2937;
}
@media (max-width: 1100px) {
    .split-row {
        grid-template-columns: repeat(2, minmax(0, 1fr));
    }
}
</style>
