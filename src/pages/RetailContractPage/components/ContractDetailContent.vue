<template>
  <div v-loading="loading" class="contract-detail">
    <el-empty v-if="!loading && !contract" description="暂无合同数据" />

    <template v-if="contract">
      <el-alert
        v-if="warnings.length"
        type="warning"
        :closable="false"
        show-icon
        class="warn"
        title="识别提示（不阻断入库）"
      >
        <div v-for="item in warnings" :key="item" class="warn-item">
          {{ item }}
        </div>
      </el-alert>

      <section class="block">
        <h4>一、双方签署信息</h4>
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="甲方企业名称">
            {{ dash(contract.customer_name) }}
          </el-descriptions-item>
          <el-descriptions-item label="电力用户编码">
            {{ dash(contract.customer_code) }}
          </el-descriptions-item>
          <el-descriptions-item label="甲方统一社会信用代码">
            {{ dash(contract.customer_credit_code) }}
          </el-descriptions-item>
          <el-descriptions-item label="甲方所在地址">
            {{ dash(contract.customer_address) }}
          </el-descriptions-item>
          <el-descriptions-item label="甲方法定代表人/经营者">
            {{ dash(contract.customer_legal_person) }}
          </el-descriptions-item>
          <el-descriptions-item label="甲方法定代表人证件号码">
            {{ dash(contract.customer_legal_id_no) }}
          </el-descriptions-item>
          <el-descriptions-item label="甲方联系人">
            {{ dash(contract.customer_contact) }}
          </el-descriptions-item>
          <el-descriptions-item label="甲方联系电话">
            {{ dash(contract.customer_phone) }}
          </el-descriptions-item>
          <el-descriptions-item label="乙方企业名称">
            {{ dash(contract.seller_name) }}
          </el-descriptions-item>
          <el-descriptions-item label="售电公司编号">
            {{ dash(contract.seller_code) }}
          </el-descriptions-item>
          <el-descriptions-item label="乙方统一社会信用代码">
            {{ dash(contract.seller_credit_code) }}
          </el-descriptions-item>
          <el-descriptions-item label="乙方企业所在地址">
            {{ dash(contract.seller_address) }}
          </el-descriptions-item>
          <el-descriptions-item label="乙方法定代表人">
            {{ dash(contract.seller_legal_person) }}
          </el-descriptions-item>
          <el-descriptions-item label="乙方法定代表人证件号码">
            {{ dash(contract.seller_legal_id_no) }}
          </el-descriptions-item>
          <el-descriptions-item label="乙方联系人">
            {{ dash(contract.seller_contact) }}
          </el-descriptions-item>
          <el-descriptions-item label="乙方联系电话">
            {{ dash(contract.seller_phone) }}
          </el-descriptions-item>
        </el-descriptions>
      </section>

      <section class="block">
        <h4>二、合同有效期与套餐模式</h4>
        <el-descriptions :column="2" border size="small">
          <el-descriptions-item label="合同有效期">
            {{ dash(contract.valid_from) }} ~ {{ dash(contract.valid_to) }}
          </el-descriptions-item>
          <el-descriptions-item label="分时曲线模式">
            {{ curveModeLabel }}
          </el-descriptions-item>
          <el-descriptions-item label="电能量零售套餐模式" :span="2">
            {{ dash(contract.package_mode) }}
          </el-descriptions-item>
          <el-descriptions-item label="电能量分时价格模式" :span="2">
            {{ dash(contract.price_mode) }}
          </el-descriptions-item>
        </el-descriptions>
      </section>

      <section class="block">
        <h4>三、价格占比</h4>
        <div class="ratio-row">
          <div class="ratio-card">
            <span>固定价格占比</span>
            <strong>{{ pct(contract.fixed_ratio) }}</strong>
          </div>
          <div class="ratio-card">
            <span>联动月度价格占比</span>
            <strong>{{ pct(contract.linked_month_ratio) }}</strong>
          </div>
          <div class="ratio-card">
            <span>联动现货价格占比</span>
            <strong>{{ pct(contract.linked_spot_ratio) }}</strong>
          </div>
        </div>
      </section>

      <section class="block">
        <h4>四、固定价格（元/兆瓦时）</h4>
        <div class="grid-twelve">
          <div v-for="item in monthRows" :key="item.month" class="grid-cell">
            <span>{{ item.month }} 月</span>
            <strong>{{ item.price === null ? "-" : item.price }}</strong>
          </div>
        </div>
      </section>

      <section class="block">
        <h4>
          五、分时曲线
          <small>{{ contract.curve_mode === "custom" ? "（自定义 24 时点）" : "（标准曲线关联时点）" }}</small>
        </h4>
        <div v-if="contract.curve_mode === 'custom'" class="grid-twelve">
          <div v-for="(value, index) in customCurve" :key="index" class="grid-cell">
            <span>{{ index }} 时</span>
            <strong>{{ value === null ? "-" : value }}</strong>
          </div>
        </div>
        <div v-else class="plain-text">
          {{ standardPoints.length ? standardPoints.join("、") : "-" }}
        </div>
      </section>

      <section class="block">
        <h4>六、市场联动与煤电联动</h4>
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="联动月度价格">
            {{ linkageText("monthly") }}
          </el-descriptions-item>
          <el-descriptions-item label="联动现货价格">
            {{ linkageText("spot") }}
          </el-descriptions-item>
        </el-descriptions>

        <div v-if="coalEnabled" class="coal-block">
          <div class="coal-title">煤电联动</div>
          <el-table :data="coalRows" size="small" border style="width: 100%">
            <el-table-column prop="name" label="计费参数" width="160" />
            <el-table-column prop="value" label="参数值" width="240" />
            <el-table-column prop="hint" label="参数说明" />
          </el-table>
        </div>
        <div v-else class="coal-off">煤电联动：未启用</div>
      </section>

      <section class="block">
        <h4>七、价差 / 上限 / 违约 / 争议 / 廉洁声明</h4>
        <el-descriptions :column="1" border size="small">
          <el-descriptions-item label="批发分摊传导单价部分">
            {{ dash(detail.spread?.wholesale_allocation_text) }}
          </el-descriptions-item>
          <el-descriptions-item label="约定价差部分">
            {{ dash(detail.spread?.agreed_spread) }}
          </el-descriptions-item>
          <el-descriptions-item label="套餐价格上限">
            {{ detail.package_cap?.has_cap ? dash(detail.package_cap?.cap_value) : "未设置数值" }}
          </el-descriptions-item>
          <el-descriptions-item label="套餐上限说明">
            {{ dash(detail.package_cap?.description) }}
          </el-descriptions-item>
          <el-descriptions-item label="违约偿付">
            {{ dash(detail.penalty?.text) }}
          </el-descriptions-item>
          <el-descriptions-item label="争议解决">
            {{ disputeText }}
          </el-descriptions-item>
          <el-descriptions-item label="廉洁声明">
            {{ detail.integrity_statement?.enabled ? "设置" : "不设置" }}
          </el-descriptions-item>
        </el-descriptions>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
    contract: { type: Object, default: null },
    loading: { type: Boolean, default: false },
});

const detail = computed(() => props.contract?.package_detail || {});
const warnings = computed(() => detail.value.extraction_meta?.warnings || []);
const monthRows = computed(() => detail.value.fixed_price_monthly || []);
const customCurve = computed(() => detail.value.custom_curve_ratios || []);
const standardPoints = computed(() => detail.value.standard_curve_points || []);

const curveModeLabel = computed(() => {
    const map = { standard: "标准曲线", custom: "自定义曲线" };
    return map[props.contract?.curve_mode] || "-";
});

const disputeText = computed(() => {
    const dispute = detail.value.dispute || {};
    if (dispute.selected_text) return dispute.selected_text;
    if (dispute.arbitration) return "提请中国广州仲裁委员会仲裁";
    if (dispute.court) return "提交原告所在地人民法院诉讼";
    return "-";
});

/* 煤电联动只存参数值，参数描述由前端固定文案提示 */
const coalEnabled = computed(() => Boolean(detail.value.coal_linkage?.enabled));

const coalRows = computed(() => {
    const coal = detail.value.coal_linkage || {};
    return [
        {
            name: "应用价格",
            value: dash(coal.applied_price),
            hint: "固定价格",
        },
        {
            name: "基准值",
            value: dash(coal.base_value),
            hint: "当指数超过/低于该参考基准值时，对固定价格进行浮动调整（计量单位：元/吨）",
        },
        {
            name: "煤电联动浮动单价",
            value: dash(coal.float_price),
            hint: "当指数超过基准值每100元/吨时，固定价格上下浮动的幅度（计量单位：元/兆瓦时）",
        },
    ];
});

const dash = (value) =>
    value === null || value === undefined || value === "" ? "-" : value;

const pct = (value) =>
    value === null || value === undefined ? "-" : `${value}%`;

const linkageText = (key) => {
    const item = detail.value.market_linkage?.[key] || {};
    if (!item.type && !item.name) return "-";
    return [item.type, item.name].filter(Boolean).join("｜");
};
</script>

<style scoped>
.contract-detail {
    padding-bottom: 8px;
}
.warn {
    margin-bottom: 16px;
}
.warn-item {
    font-size: 12px;
    line-height: 1.6;
}
.block {
    margin-bottom: 20px;
}
.block h4 {
    margin: 0 0 10px;
    font-size: 14px;
    font-weight: 600;
    color: #303133;
}
.block h4 small {
    margin-left: 6px;
    font-weight: 400;
    color: #909399;
}
.ratio-row {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 12px;
}
.ratio-card {
    border: 1px solid #ebeef5;
    border-radius: 6px;
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.ratio-card span {
    font-size: 12px;
    color: #909399;
}
.ratio-card strong {
    font-size: 18px;
    color: #303133;
}
.grid-twelve {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 6px;
}
.grid-cell {
    border: 1px solid #ebeef5;
    border-radius: 4px;
    padding: 6px 4px;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 3px;
}
.grid-cell span {
    font-size: 11px;
    color: #909399;
    white-space: nowrap;
}
.grid-cell strong {
    font-size: 12px;
    color: #303133;
    white-space: nowrap;
}
.plain-text {
    font-size: 13px;
    color: #606266;
    line-height: 1.8;
}
.coal-block {
    margin-top: 12px;
}
.coal-title {
    margin-bottom: 8px;
    font-size: 13px;
    color: #606266;
}
.coal-off {
    margin-top: 10px;
    font-size: 13px;
    color: #909399;
}
</style>
