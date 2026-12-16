<template>
  <div class="retail-result">
    <div class="head">
      <div class="head-title">
        <b>{{
          period.mode === "year"
            ? "年度售价与总收益"
            : `${period.month} 月售价与收益`
        }}</b>
        <span class="pill"
          >{{ customerCount }} 家客户 ·
          {{ period.mode === "year" ? "12 个月" : "单月" }}</span
        >
      </div>
      <span v-if="totals.q" class="winner" :class="totals.winner">
        收入更优：{{ modeName(totals.winner) }}
      </span>
    </div>

    <div class="hero">
      <div class="kpi main">
        <div class="kpi-t">
          按各客户签约套餐的{{
            period.mode === "year" ? "年度" : "当月"
          }}零售电价（电量加权）
        </div>
        <div class="kpi-v">
          {{ price(totals.avgPrice) }}<small>元/MWh</small>
        </div>
        <div class="kpi-sub">折合 {{ kwh(totals.avgPrice) }} 元/kWh</div>
      </div>
      <div class="kpi">
        <div class="kpi-t">
          {{ period.mode === "year" ? "全年" : "当月" }}零售电费总收入
        </div>
        <div class="kpi-v">{{ yuan(totals.fee) }}<small>元</small></div>
        <div class="kpi-sub">
          用电量 {{ qty(totals.q) }} MWh · {{ customerCount }} 家客户
        </div>
      </div>
      <div class="kpi">
        <div class="kpi-t">相比另一模式多得收入</div>
        <div class="kpi-v">{{ yuan(totals.diff) }}<small>元</small></div>
        <div class="kpi-sub">
          电价差 {{ price(totals.q ? totals.diff / totals.q : 0) }} 元/MWh
        </div>
      </div>
    </div>

    <div class="compare-strip">
      <div class="cmp-item">
        <span>标准平价</span>
        <b>{{ price(totals.q ? totals.stdFee / totals.q : 0) }}</b
        ><i>元/MWh</i>
        <em>{{ yuan(totals.stdFee) }} 元</em>
      </div>
      <div class="cmp-item">
        <span>竞价配置</span>
        <b>{{ price(totals.q ? totals.bidFee / totals.q : 0) }}</b
        ><i>元/MWh</i>
        <em>{{ yuan(totals.bidFee) }} 元</em>
      </div>
      <div class="cmp-item">
        <span>峰谷净调节</span>
        <b :class="{ neg: Number(totals.pvNet) < 0 }">{{
          yuan(totals.pvNet)
        }}</b
        ><i>元</i>
      </div>
      <div class="cmp-item">
        <span>封顶返还</span>
        <b>{{ yuan(totals.refund) }}</b
        ><i>元</i>
        <em>逐月封顶合计</em>
      </div>
    </div>

    <div class="kpi-row">
      <div class="mini">
        <span>{{ period.mode === "year" ? "全年" : "当月" }}用电量</span>
        <b>{{ qty(totals.q) }}</b
        ><i>MWh</i>
      </div>
      <div class="mini">
        <span>标平综合价（含峰谷）</span>
        <b>{{ price(totals.q ? totals.stdFee / totals.q : 0) }}</b
        ><i>元/MWh</i>
      </div>
      <div class="mini">
        <span>竞价综合价（含峰谷）</span>
        <b>{{ price(totals.q ? totals.bidFee / totals.q : 0) }}</b
        ><i>元/MWh</i>
      </div>
      <div class="mini">
        <span>客户数 / 峰谷净调节</span>
        <b>{{ customerCount }}</b
        ><i>家</i>
        <em :class="{ neg: Number(totals.pvNet) < 0 }"
          >/ {{ yuan(totals.pvNet) }} 元</em
        >
      </div>
    </div>

    <div class="section-head">
      <b>{{
        period.mode === "year" ? "全年逐月明细与汇总" : `${period.month} 月明细`
      }}</b>
      <span class="pill">{{ period.mode === "year" ? "全年" : "单月" }}</span>
    </div>

    <el-table
      :data="tableData"
      size="small"
      class="result-table"
      :row-class-name="rowClass"
      empty-text="暂无零售测算数据"
    >
      <el-table-column label="月份" min-width="112">
        <template #default="{ row }">
          <span>{{ row.monthLabel }}</span>
          <el-tag
            v-if="row.extrapolated"
            size="small"
            type="warning"
            effect="light"
            class="extrap-tag"
          >
            外推
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="用电量 (MWh)" align="right" min-width="104">
        <template #default="{ row }">{{ qty(row.q) }}</template>
      </el-table-column>
      <el-table-column label="月度价 (元/MWh)" align="right" min-width="112">
        <template #default="{ row }">{{ price(row.monthPrice) }}</template>
      </el-table-column>
      <el-table-column
        label="标平综合价 (元/MWh)"
        align="right"
        min-width="124"
      >
        <template #default="{ row }">{{ price(row.stdPrice) }}</template>
      </el-table-column>
      <el-table-column label="当月上限 (元/MWh)" align="right" min-width="132">
        <template #default="{ row }">
          <span>{{ price(row.cap) }}</span>
          <el-tag
            v-if="row.capReference && row.cap !== null && row.cap !== undefined"
            size="small"
            type="info"
            effect="plain"
            class="ref-tag"
          >
            参考
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column
        label="竞价综合价（封顶前，不含峰谷）(元/MWh)"
        align="right"
        min-width="200"
      >
        <template #default="{ row }">{{ price(row.bidPreUnit) }}</template>
      </el-table-column>
      <el-table-column
        label="封顶后（不含峰谷）(元/MWh)"
        align="right"
        min-width="150"
      >
        <template #default="{ row }">{{ price(row.bidCappedUnit) }}</template>
      </el-table-column>
      <el-table-column label="月度返还 (万元)" align="right" min-width="110">
        <template #default="{ row }">{{ wan(row.refund) }}</template>
      </el-table-column>
      <el-table-column label="净调节 (万元)" align="right" min-width="112">
        <template #default="{ row }">
          <span :class="{ neg: Number(row.netAdj) < 0 }">{{
            wan(row.netAdj)
          }}</span>
        </template>
      </el-table-column>
      <el-table-column label="月零售额 (万元)" align="right" min-width="140">
        <template #default="{ row }">{{ wan(row.retailIncome) }}</template>
      </el-table-column>
    </el-table>

    <div class="pv-block">
      <div class="section-head pv-head" @click="pvOpen = !pvOpen">
        <b>峰谷调节明细（按客户 / 月）</b>
        <span class="pill">含外推月</span>
        <span class="pv-toggle">{{ pvOpen ? "收起" : "展开" }}</span>
      </div>
      <template v-if="pvOpen">
        <div class="pv-tools">
          <el-select v-model="pvCustomer" size="small" style="width: 180px">
            <el-option label="全部客户" :value="0" />
            <el-option
              v-for="item in pvCustomerOptions"
              :key="item.id"
              :label="item.name"
              :value="item.id"
            />
          </el-select>
          <span class="pv-hint"
            >净调节 = 峰加 + 谷返；金额已按客户电量系数缩放</span
          >
        </div>
        <el-table
          :data="pvFilteredRows"
          size="small"
          class="result-table"
          empty-text="暂无峰谷调节明细（未开启峰谷或缺少逐日数据）"
        >
          <el-table-column
            label="客户"
            prop="customerName"
            min-width="140"
            show-overflow-tooltip
          />
          <el-table-column label="月份" width="96">
            <template #default="{ row }">
              <span>{{ row.month }} 月</span>
              <el-tag
                v-if="row.extrapolated"
                size="small"
                type="warning"
                effect="light"
                class="extrap-tag"
              >
                外推
              </el-tag>
            </template>
          </el-table-column>
          <el-table-column label="天数" width="64" align="right" prop="days" />
          <el-table-column label="峰均价比" width="92" align="right">
            <template #default="{ row }">{{ ratio(row.actPeak) }}</template>
          </el-table-column>
          <el-table-column label="谷均价比" width="92" align="right">
            <template #default="{ row }">{{ ratio(row.actValley) }}</template>
          </el-table-column>
          <el-table-column label="峰电量 (MWh)" width="112" align="right">
            <template #default="{ row }">{{ qty(row.qPeak) }}</template>
          </el-table-column>
          <el-table-column label="谷电量 (MWh)" width="112" align="right">
            <template #default="{ row }">{{ qty(row.qValley) }}</template>
          </el-table-column>
          <el-table-column label="峰加 (万元)" width="100" align="right">
            <template #default="{ row }">{{ wan(row.peakAdj) }}</template>
          </el-table-column>
          <el-table-column label="谷返 (万元)" width="100" align="right">
            <template #default="{ row }">{{ wan(row.valleyRefund) }}</template>
          </el-table-column>
          <el-table-column label="净调节 (万元)" width="112" align="right">
            <template #default="{ row }">
              <span :class="{ neg: Number(row.net) < 0 }">{{
                wan(row.net)
              }}</span>
            </template>
          </el-table-column>
        </el-table>
      </template>
    </div>

    <div class="note">
      <b>年度总账（售电公司收入口径）</b>：标准平价全年收入
      {{ yuan(totals.stdFee) }} 元，竞价配置全年收入（封顶后）
      {{
        yuan(totals.bidFee)
      }}
      元；各客户按自身曲线分别测算、分别封顶后合计，返还
      {{ yuan(totals.refund) }} 元；峰谷调节净{{
        Number(totals.pvNet) >= 0 ? "增收" : "减收"
      }}
      {{ yuan(Math.abs(Number(totals.pvNet) || 0)) }} 元，{{
        yuan(totals.diff)
      }}
      元收入差额由{{ modeName(totals.winner) }}模式贡献。
    </div>
    <div class="note hint">
      说明：月度标平/竞价综合价均为电能量价格（含分摊传导、约定价差），按客户各月分时电量加权；「竞价综合价（封顶前）」与上限比较口径一致，不含峰谷调节。竞价封顶前价
      = 电能量价 + 批发分摊 +
      约定价差；超过当月上限的部分按当月电量返还。封顶逐月判断：月度返还 =
      max(竞价电能量价 + 约定价差 − 标平电能量价 × 系数, 0) ×
      当月电量，年度返还即各月返还之和。表中「当月上限」逐月判断是否触顶；年度合计行的上限只是按电量加权的参考值，不用于判断。峰谷调节在封顶之后单独叠加；无现货分时数据的月份不纳入全年测算。「净调节」列与峰谷调节明细同口径按月份合计；「计算月零售额」=
      当月用电量 ×
      该客户年度实际采用模式的零售综合价（含峰谷净调节与逐月封顶返还）。
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from "vue";
import { useSigningGuidanceStore } from "@/store/signingGuidance";
import { price, qty, wan, yuan, kwh, monthLabel } from "../resultFormat";

const props = defineProps({
  data: { type: Object, required: true },
  period: { type: Object, required: true },
});

const store = useSigningGuidanceStore();

const totals = computed(() => props.data.totals);
const customerCount = computed(() =>
  props.data.results.reduce(
    (total, item) => total + (item.members?.length || 0),
    0,
  ),
);

const pvOpen = ref(false);
const pvCustomer = ref(0);
const pvRows = computed(() => {
  const list = [];
  (props.data.results || []).forEach((group) => {
    list.push(...(group.pvDetails || []));
  });
  return list.sort(
    (a, b) =>
      a.month - b.month ||
      String(a.customerName).localeCompare(String(b.customerName)),
  );
});
const pvCustomerOptions = computed(() => {
  const map = new Map();
  pvRows.value.forEach((row) => {
    if (!map.has(row.customerId))
      map.set(row.customerId, { id: row.customerId, name: row.customerName });
  });
  return [...map.values()];
});
const pvFilteredRows = computed(() =>
  pvCustomer.value
    ? pvRows.value.filter((row) => row.customerId === pvCustomer.value)
    : pvRows.value,
);
// 汇总表「净调节」列：与峰谷调节明细同口径，按月份合计
const pvNetByMonth = computed(() => {
  const map = new Map();
  pvRows.value.forEach((row) => {
    const month = Number(row.month);
    map.set(month, (map.get(month) || 0) + (Number(row.net) || 0));
  });
  return map;
});
// 汇总表「计算月零售额」列：与毛利页逐月零售收入同口径
const incomeByMonth = computed(() => {
  const map = new Map();
  (props.data.results || []).forEach((group) => {
    (group.marginMonths || []).forEach((row) => {
      const month = Number(row.month);
      map.set(month, (map.get(month) || 0) + (Number(row.income) || 0));
    });
  });
  return map;
});
const ratio = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(3) : "—";
};

function modeName(winner) {
  if (winner === "std") return "标准平价模式";
  if (winner === "bid") return "竞价配置模式";
  return "两模式持平";
}

const monthRows = computed(() => {
  const map = new Map();
  props.data.results.forEach((group) => {
    (group.rows || []).forEach((row) => {
      const q = Number(row.q) || 0;
      let item = map.get(row.month);
      if (!item) {
        item = {
          month: Number(row.month),
          q: 0,
          stdFee: 0,
          bidFee: 0,
          refund: 0,
          monthPriceW: 0,
          monthPriceQ: 0,
          bidPreQ: 0,
          bidCappedQ: 0,
          capW: 0,
          capQ: 0,
          plans: new Set(),
          extrapolated: false,
        };
        map.set(row.month, item);
      }
      item.q += q;
      item.stdFee += Number(row.stdFee) || 0;
      item.bidFee += Number(row.bidFee) || 0;
      item.refund += (Number(row.refundPer) || 0) * q;
      item.bidPreQ += q * (Number(row.bidPreUnit) || 0);
      item.bidCappedQ += q * (Number(row.bidCappedUnit) || 0);
      if (
        row.cap !== null &&
        row.cap !== undefined &&
        Number.isFinite(Number(row.cap))
      ) {
        item.capW += q * Number(row.cap);
        item.capQ += q;
      }
      if (
        row.monthPrice !== null &&
        row.monthPrice !== undefined &&
        Number.isFinite(Number(row.monthPrice))
      ) {
        item.monthPriceW += q * Number(row.monthPrice);
        item.monthPriceQ += q;
      }
      item.plans.add(row.plan);
      item.extrapolated = item.extrapolated || Boolean(row.extrapolated);
    });
  });
  return [...map.values()]
    .sort((a, b) => a.month - b.month)
    .map((item) => ({
      month: item.month,
      monthLabel: monthLabel(store.year, item.month),
      q: item.q,
      monthPrice: item.monthPriceQ ? item.monthPriceW / item.monthPriceQ : null,
      stdPrice: item.q ? item.stdFee / item.q : 0,
      bidPreUnit: item.q ? item.bidPreQ / item.q : 0,
      bidCappedUnit: item.q ? item.bidCappedQ / item.q : 0,
      cap: item.capQ ? item.capW / item.capQ : null,
      refund: item.refund,
      netAdj: pvNetByMonth.value.get(item.month) || 0,
      retailIncome: incomeByMonth.value.get(item.month) || 0,
      planLabel:
        item.plans.size > 1
          ? "混合"
          : item.plans.has("std")
            ? "标准平价"
            : "竞价配置",
      extrapolated: item.extrapolated,
      isTotal: false,
    }));
});

const tableData = computed(() => {
  const rows = monthRows.value;
  if (props.period.mode !== "year" || !rows.length) return rows;
  const total = totals.value;
  const monthPriceWeight = rows.reduce(
    (sum, row) => sum + row.q * (Number(row.monthPrice) || 0),
    0,
  );
  // 年度视图的上限仅为按电量加权的参考值，不用于判断
  const capQ = rows.reduce(
    (sum, row) => sum + (row.cap === null || row.cap === undefined ? 0 : row.q),
    0,
  );
  const capW = rows.reduce(
    (sum, row) =>
      sum + (row.cap === null || row.cap === undefined ? 0 : row.q * row.cap),
    0,
  );
  return [
    ...rows,
    {
      monthLabel: "全年合计/加权",
      q: total.q,
      monthPrice: total.q ? monthPriceWeight / total.q : null,
      stdPrice: total.q ? total.stdFee / total.q : 0,
      bidPreUnit: total.bidPre,
      bidCappedUnit: total.bidCapped,
      cap: capQ ? capW / capQ : null,
      capReference: true,
      refund: total.refund,
      netAdj: Number(total.pvNet) || 0,
      retailIncome: Number(total.income) || 0,
      planLabel: "—",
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
.winner {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  background: #ecfdf5;
  color: #047857;
}
.winner.std {
  background: #eef2ff;
  color: #3730a3;
}
.winner.bid {
  background: #eff6ff;
  color: #1d4ed8;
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
  background: linear-gradient(180deg, #f2f7ff, #e9f1fe);
  border-color: #c9dcfa;
}
.kpi.main .kpi-v {
  color: #1d4ed8;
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
.compare-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
  padding: 10px 14px;
  border: 1px solid #dbe6f5;
  border-radius: 10px;
  background: #f8fbff;
  font-size: 11.5px;
  color: #5b6675;
}
.cmp-item {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
}
.cmp-item span {
  color: #6b7280;
}
.cmp-item b {
  font-size: 15px;
  color: #1f2937;
}
.cmp-item b.neg {
  color: #dc2626;
}
.cmp-item i {
  font-style: normal;
  font-size: 10.5px;
  color: #8b95a5;
}
.cmp-item em {
  font-style: normal;
  margin-left: auto;
  color: #8b95a5;
}
.kpi-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
  margin-top: 12px;
}
.mini {
  border: 1px solid #e6edf6;
  border-radius: 10px;
  padding: 10px 12px;
  background: #fbfcfe;
}
.mini span {
  display: block;
  font-size: 11px;
  color: #6b7280;
  line-height: 1.4;
}
.mini b {
  font-size: 17px;
  font-weight: 700;
  color: #1f2937;
}
.mini i {
  margin-left: 3px;
  font-style: normal;
  font-size: 10.5px;
  color: #8b95a5;
}
.mini em {
  margin-left: 6px;
  font-style: normal;
  font-size: 11.5px;
  color: #6b7280;
}
.mini em.neg {
  color: #dc2626;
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
.ref-tag {
  margin-left: 4px;
}
.pv-block {
  margin-top: 16px;
}
.pv-head {
  cursor: pointer;
  user-select: none;
}
.pv-toggle {
  margin-left: auto;
  font-size: 11.5px;
  color: #2c6fbb;
}
.pv-tools {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 8px;
}
.pv-hint {
  font-size: 11.5px;
  color: #8b95a5;
}
.neg {
  color: #dc2626;
}
.note {
  margin-top: 12px;
  padding: 10px 12px;
  border: 1px solid #e6edf6;
  border-radius: 8px;
  background: #fbfcfe;
  font-size: 11.5px;
  line-height: 1.7;
  color: #5b6675;
}
.note b {
  color: #1f2937;
}
.note.hint {
  border-color: #f8e7c5;
  background: #fffaf0;
  color: #8a5a10;
}
:deep(.total-row td) {
  font-weight: 700;
  background: #f7f9fc;
  color: #1f2937;
}
@media (max-width: 1100px) {
  .kpi-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
</style>
