<template>
  <div class="analysis-page">
    <PageHeader
      title="客户用电量分析"
      subtitle="基于客户档案与历史上传的逐时用电数据分析用电特征"
      icon="bi bi-graph-up-arrow"
    >
      <template #actions>
        <el-button plain @click="formulaVisible = true">
          <i class="bi bi-journal-text" />
          <span class="btn-text">查看公式</span>
        </el-button>
      </template>
    </PageHeader>

    <FormulaDrawer v-model="formulaVisible" />

    <el-card shadow="never" class="filter-card">
      <div class="toolbar">
        <div class="field">
          <label>客户</label>
          <el-select
            v-model="customerId"
            filterable
            remote
            clearable
            :remote-method="searchCustomers"
            :loading="customerLoading"
            placeholder="搜索客户编码 / 名称"
            style="width: 340px"
            @change="handleCustomerChange"
          >
            <el-option
              v-for="item in customers"
              :key="item.id"
              :label="`${item.customer_name}（${item.customer_code}）`"
              :value="item.id"
            />
          </el-select>
        </div>
        <div v-if="tab === 'assessment'" class="field">
          <label>月份</label>
          <el-select
            v-model="month"
            :disabled="!assessmentMonths.length"
            placeholder="暂无真实数据月份"
            style="width: 190px"
            @change="loadAssessment"
          >
            <el-option
              v-for="item in assessmentMonths"
              :key="item.ym"
              :label="item.label"
              :value="item.ym"
            />
          </el-select>
          <span class="field-hint">仅统计真实上传数据，不含补全</span>
        </div>
        <div v-if="monthly?.range?.start" class="toolbar-info">
          数据区间 {{ monthly.range.start }} ~ {{ monthly.range.end }} ·
          {{ monthly.range.days }} 天
        </div>
      </div>
    </el-card>

    <div class="tabs">
      <button
        v-for="item in TABS"
        :key="item.key"
        type="button"
        class="tab-btn"
        :class="{ active: tab === item.key }"
        @click="tab = item.key"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-if="!customerId" class="empty-page">请选择一个客户查看用电分析</div>

    <div v-else-if="monthlyLoading" class="loading-card" v-loading="true" />

    <template v-else-if="tab === 'assessment'">
      <div v-if="assessmentLoading" class="loading-card" v-loading="true" />
      <div v-else-if="!assessmentMonths.length" class="empty-page">
        该客户暂无真实用电数据
      </div>
      <div
        v-else-if="!assessment || !assessment.range?.days"
        class="empty-page"
      >
        该客户所选月份暂无真实用电数据
      </div>
      <template v-else>
        <SectionCard
          eyebrow="OVERVIEW"
          title="用电概览"
          :subtitle="assessment.month_label"
        >
          <OverviewSection :data="assessment" />
        </SectionCard>

        <SectionCard
          eyebrow="PEAK & VALLEY"
          title="峰平谷电量分布"
          subtitle="尖段并入峰段统计"
        >
          <PeakValleySection :data="assessment" />
        </SectionCard>

        <SectionCard
          eyebrow="DAILY CURVE ANALYSIS"
          title="日曲线分析"
          subtitle="日电量与日前电价的关系"
        >
          <DailyCurveSection :data="assessment" />
        </SectionCard>

        <SectionCard
          eyebrow="HOURLY CURVE ANALYSIS"
          title="小时曲线分析"
          subtitle="24 小时平均用电与平均电价"
        >
          <HourlyCurveSection :data="assessment" />
        </SectionCard>

        <SectionCard
          eyebrow="CURVE COMPARISON"
          title="负荷曲线对比分析"
          subtitle="以用户负荷曲线为基准比较，均价越低说明现货成本越低、曲线价值越高"
        >
          <CurveCompareSection :data="assessment.curve_compare" />
        </SectionCard>

        <SectionCard eyebrow="CONCLUSION" title="测算结果小结">
          <ConclusionSection :data="assessment.conclusion" />
        </SectionCard>
      </template>
    </template>

    <template v-else>
      <MonthlyCompareSection :data="monthly" />
    </template>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import { listCustomers } from "@/pages/RetailCustomerPage/api";
import { getMonthlyCompare, getUsageAnalysis } from "./api";
import SectionCard from "./components/SectionCard.vue";
import OverviewSection from "./components/OverviewSection.vue";
import PeakValleySection from "./components/PeakValleySection.vue";
import DailyCurveSection from "./components/DailyCurveSection.vue";
import HourlyCurveSection from "./components/HourlyCurveSection.vue";
import CurveCompareSection from "./components/CurveCompareSection.vue";
import ConclusionSection from "./components/ConclusionSection.vue";
import MonthlyCompareSection from "./components/MonthlyCompareSection.vue";
import FormulaDrawer from "./components/FormulaDrawer.vue";

const TABS = [
  { key: "monthly", label: "年度分析" },
  { key: "assessment", label: "用电评估" },
];

const tab = ref("monthly");
const formulaVisible = ref(false);
const customers = ref([]);
const customerId = ref(null);
const customerLoading = ref(false);
const months = ref([]);
const month = ref("");
const monthly = ref(null);
const monthlyLoading = ref(false);
const assessment = ref(null);
const assessmentLoading = ref(false);
// 用电评估只列有真实上传数据的月份；年度分析仍使用含补全的全部月份
const assessmentMonths = computed(() =>
  months.value.filter((item) => Number(item.real_days) > 0),
);

let customerSeq = 0;
let assessmentSeq = 0;
let searchTimer = null;

const loadCustomers = async (keyword = "") => {
  customerLoading.value = true;
  try {
    const res = await listCustomers({
      keyword: keyword.trim(),
      page: 1,
      page_size: 50,
    });
    customers.value = res.data?.data?.items || [];
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "加载客户列表失败");
  } finally {
    customerLoading.value = false;
  }
};

const searchCustomers = (keyword) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadCustomers(keyword || ""), 300);
};

const loadAssessment = async () => {
  const id = customerId.value;
  const targetMonth = month.value;
  if (!id || !targetMonth) {
    assessment.value = null;
    return;
  }
  const seq = (assessmentSeq += 1);
  assessmentLoading.value = true;
  try {
    const res = await getUsageAnalysis(id, targetMonth);
    if (seq !== assessmentSeq) return;
    assessment.value = res.data?.data || null;
  } catch (error) {
    if (seq !== assessmentSeq) return;
    assessment.value = null;
    ElMessage.error(error.response?.data?.error || "加载用电分析失败");
  } finally {
    if (seq === assessmentSeq) assessmentLoading.value = false;
  }
};

const handleCustomerChange = async (id) => {
  const seq = (customerSeq += 1);
  monthly.value = null;
  assessment.value = null;
  months.value = [];
  month.value = "";
  if (!id) return;

  monthlyLoading.value = true;
  try {
    const res = await getMonthlyCompare(id);
    if (seq !== customerSeq) return;
    monthly.value = res.data?.data || null;
    months.value = monthly.value?.months || [];
    const realMonths = months.value.filter(
      (item) => Number(item.real_days) > 0,
    );
    month.value = realMonths.length ? realMonths[realMonths.length - 1].ym : "";
    if (month.value) await loadAssessment();
  } catch (error) {
    if (seq !== customerSeq) return;
    ElMessage.error(error.response?.data?.error || "加载月度用电数据失败");
  } finally {
    if (seq === customerSeq) monthlyLoading.value = false;
  }
};

onMounted(() => loadCustomers());
</script>

<style scoped>
.analysis-page {
  padding: 18px 22px 40px;
  min-height: inherit;
  background:
    radial-gradient(
      900px 340px at 0% 0%,
      rgba(219, 234, 254, 0.6),
      rgba(219, 234, 254, 0) 70%
    ),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}
.btn-text {
  margin-left: 5px;
}
.filter-card {
  margin-top: 14px;
  border-radius: 10px;
}
.toolbar {
  display: flex;
  align-items: flex-end;
  gap: 22px;
  flex-wrap: wrap;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.field label {
  font-size: 12px;
  color: #64748b;
}
.field-hint {
  font-size: 11px;
  color: #94a3b8;
}
.toolbar-info {
  margin-left: auto;
  font-size: 12px;
  color: #94a3b8;
  padding-bottom: 6px;
}
.tabs {
  display: flex;
  gap: 28px;
  margin-top: 16px;
  border-bottom: 1px solid #e8edf3;
}
.tab-btn {
  position: relative;
  border: none;
  background: transparent;
  padding: 10px 2px 12px;
  font-size: 14px;
  color: #64748b;
  cursor: pointer;
}
.tab-btn.active {
  color: #1f2937;
  font-weight: 600;
}
.tab-btn.active::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  bottom: -1px;
  height: 2px;
  border-radius: 2px;
  background: #e8a33d;
}
.loading-card {
  margin-top: 18px;
  height: 240px;
  background: #fff;
  border-radius: 10px;
}
.empty-page {
  margin-top: 18px;
  padding: 70px 20px;
  text-align: center;
  color: #94a3b8;
  font-size: 13px;
  background: #fff;
  border: 1px dashed #e2e8f0;
  border-radius: 10px;
}
</style>
