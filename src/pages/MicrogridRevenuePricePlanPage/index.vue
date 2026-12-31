<template>
  <div class="rev-price-page">
    <PageHeader
      title="分时电价方案"
      subtitle="全广东省通用，不区分园区；一套方案可覆盖多个自然月，同一月份只能属于一个方案"
      icon="bi bi-cash-coin"
    >
      <template #actions>
        <el-button size="small" :loading="loading" @click="reload">
          <i class="bi bi-arrow-clockwise" /> 重新加载
        </el-button>
        <el-button size="small" type="primary" @click="openCreate">
          <i class="bi bi-plus-lg" /> 新建方案
        </el-button>
      </template>
    </PageHeader>

    <el-card shadow="never" class="section-card">
      <div class="card-head">
        <span class="dot"></span>
        <span class="card-title">月份覆盖</span>
        <span class="card-sub">选定年份查看哪几个月已有电价方案；缺月时收益归因会直接拒绝计算</span>
        <el-select v-model="coverageYear" size="small" class="year-select" @change="loadCoverage">
          <el-option v-for="y in yearOptions" :key="y" :label="`${y} 年`" :value="y" />
        </el-select>
      </div>
      <div class="month-grid">
        <div
          v-for="m in coverage"
          :key="m.month"
          class="month-chip"
          :class="{ covered: m.covered }"
        >
          <span class="month-num">{{ m.month.slice(5) }} 月</span>
          <span class="month-plan">{{ m.plan_name || "未配置" }}</span>
        </div>
      </div>
    </el-card>

    <el-card shadow="never" class="section-card">
      <div class="card-head">
        <span class="dot"></span>
        <span class="card-title">方案列表</span>
        <span class="card-sub">共 {{ plans.length }} 个方案</span>
      </div>
      <el-table :data="plans" size="small" empty-text="暂无电价方案，请点击右上角「新建方案」">
        <el-table-column prop="plan_name" label="方案名称" min-width="180" />
        <el-table-column label="适用月份" min-width="260">
          <template #default="{ row }">
            <el-tag v-for="m in row.months" :key="m" size="small" effect="plain" class="month-tag">
              {{ m }}
            </el-tag>
            <span v-if="!row.months.length" class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="电价段" width="150">
          <template #default="{ row }">
            购电 {{ countOf(row, "purchase") }} 段 / 上网 {{ countOf(row, "feedin") }} 段
          </template>
        </el-table-column>
        <el-table-column label="状态" width="90">
          <template #default="{ row }">
            <el-tag :type="row.enabled ? 'success' : 'info'" size="small" effect="plain">
              {{ row.enabled ? "启用" : "停用" }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="remark" label="备注" min-width="160">
          <template #default="{ row }">{{ row.remark || "—" }}</template>
        </el-table-column>
        <el-table-column prop="updated_at" label="更新时间" width="170" />
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
            <el-button link type="danger" @click="remove(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="form.id ? '编辑电价方案' : '新建电价方案'" width="760px">
      <el-form label-width="110px">
        <el-form-item label="方案名称">
          <el-input v-model="form.plan_name" placeholder="如 2026年9-12月广东代购电" maxlength="64" />
        </el-form-item>
        <el-form-item label="适用月份">
          <div class="month-picker">
            <el-select v-model="formYear" size="small" class="picker-year">
              <el-option v-for="y in yearOptions" :key="y" :label="`${y} 年`" :value="y" />
            </el-select>
            <span class="form-tip">
              已选：{{ selectedMonths.length ? selectedMonths.join("、") : "未选择" }}（跨年份请切换年份后再勾选）
            </span>
          </div>
          <el-checkbox-group v-model="formMonthsOfYear" class="month-check-grid">
            <el-checkbox v-for="m in 12" :key="m" :value="m">
              {{ String(m).padStart(2, "0") }} 月
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-form-item label="启用">
          <el-switch v-model="form.enabled" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remark" maxlength="255" placeholder="选填，如电价文件来源" />
        </el-form-item>
      </el-form>

      <div class="cfg-subhead">
        <span>分时电价（购电需覆盖全天 24 小时）</span>
        <div>
          <el-button size="small" plain @click="addPrice('purchase')">
            <i class="bi bi-plus-lg" /> 添加购电
          </el-button>
          <el-button size="small" plain @click="addPrice('feedin')">
            <i class="bi bi-plus-lg" /> 添加上网
          </el-button>
        </div>
      </div>
      <div v-if="!form.prices.length" class="cfg-empty">暂无电价</div>
      <div v-for="(p, i) in form.prices" :key="`p${i}`" class="cfg-row">
        <el-select v-model="p.price_type" style="width: 110px">
          <el-option label="购电" value="purchase" />
          <el-option label="上网" value="feedin" />
        </el-select>
        <el-input v-model="p.begin_time" placeholder="起 HH:mm" style="width: 110px" />
        <el-input v-model="p.end_time" placeholder="止 HH:mm" style="width: 110px" />
        <el-input-number
          v-model="p.price"
          :controls="false"
          :precision="6"
          :step="0.01"
          placeholder="元/kWh"
          style="width: 150px"
        />
        <el-button type="danger" text @click="form.prices.splice(i, 1)">删除</el-button>
      </div>
      <p class="cfg-hint">
        <i class="bi bi-info-circle" /> 购电价须覆盖全天 24 小时；上网电价缺失时 J上网 标为不可核验；零价/负价保留原值。
      </p>

      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="submit">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import request from "@/utils/request";

const now = new Date();
const yearOptions = [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1];

const plans = ref([]);
const loading = ref(false);
const saving = ref(false);
const dialogVisible = ref(false);
const coverageYear = ref(now.getFullYear());
const coverage = ref([]);

const form = reactive(emptyForm());
const formYear = ref(now.getFullYear());
// 当前年份勾选的月份；切换年份时与 form.months 双向同步
const formMonthsOfYear = ref([]);

function emptyForm() {
  return {
    id: null,
    plan_name: "",
    months: [],
    prices: [],
    enabled: true,
    remark: "",
  };
}

const selectedMonths = computed(() => [...form.months].sort());

function countOf(row, type) {
  return (row.prices || []).filter((p) => p.price_type === type).length;
}

async function loadPlans() {
  loading.value = true;
  try {
    const res = await request.get("/api/microgrid-revenue-price-plan/list");
    plans.value = res.data?.data || [];
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "读取电价方案失败");
  } finally {
    loading.value = false;
  }
}

async function loadCoverage() {
  try {
    const res = await request.get("/api/microgrid-revenue-price-plan/coverage", {
      params: { year: coverageYear.value },
    });
    coverage.value = res.data?.data?.months || [];
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "读取月份覆盖失败");
  }
}

async function reload() {
  await Promise.all([loadPlans(), loadCoverage()]);
  ElMessage.success("已重新加载");
}

function openCreate() {
  Object.assign(form, emptyForm());
  formYear.value = coverageYear.value;
  formMonthsOfYear.value = [];
  lastYear = formYear.value;
  dialogVisible.value = true;
}

function openEdit(row) {
  Object.assign(form, {
    id: row.id,
    plan_name: row.plan_name,
    months: [...(row.months || [])],
    prices: (row.prices || []).map((p) => ({ ...p })),
    enabled: row.enabled,
    remark: row.remark || "",
  });
  // 默认展示方案里最早月份所属年份
  const first = [...form.months].sort()[0];
  formYear.value = first ? Number(first.slice(0, 4)) : coverageYear.value;
  syncYearSelection();
  lastYear = formYear.value;
  dialogVisible.value = true;
}

function syncYearSelection() {
  const prefix = `${formYear.value}-`;
  formMonthsOfYear.value = form.months
    .filter((m) => m.startsWith(prefix))
    .map((m) => Number(m.slice(5)));
}

// 切换年份：先把上一年的勾选写回 form.months，再载入新一年的勾选
let lastYear = formYear.value;
watch(formYear, (year) => {
  if (!dialogVisible.value || year === lastYear) return;
  const prefix = `${lastYear}-`;
  const others = form.months.filter((m) => !m.startsWith(prefix));
  const picked = formMonthsOfYear.value.map((m) => `${prefix}${String(m).padStart(2, "0")}`);
  form.months = [...others, ...picked].sort();
  lastYear = year;
  syncYearSelection();
});

function applyYearSelection() {
  const prefix = `${formYear.value}-`;
  const others = form.months.filter((m) => !m.startsWith(prefix));
  const picked = formMonthsOfYear.value.map((m) => `${prefix}${String(m).padStart(2, "0")}`);
  form.months = [...others, ...picked].sort();
}

// 勾选即时反映到「已选」提示，提交时再校验
watch(formMonthsOfYear, () => applyYearSelection(), { deep: true });

function addPrice(type) {
  form.prices.push({
    price_type: type,
    begin_time: type === "purchase" ? "00:00" : "00:00",
    end_time: "24:00",
    price: null,
  });
}

function validate() {
  const issues = [];
  if (!form.plan_name.trim()) issues.push("方案名称不能为空");
  applyYearSelection();
  if (!form.months.length) issues.push("请至少选择一个月份");
  if (!form.prices.length) issues.push("请至少配置一条电价");
  form.prices.forEach((p, i) => {
    if (!p.begin_time || !p.end_time || p.price == null) issues.push(`电价第 ${i + 1} 行不完整`);
  });
  return issues;
}

async function submit() {
  const issues = validate();
  if (issues.length) {
    ElMessage.error(issues.join("；"));
    return;
  }
  saving.value = true;
  try {
    await request.post("/api/microgrid-revenue-price-plan/save", {
      id: form.id,
      plan_name: form.plan_name.trim(),
      months: form.months,
      prices: form.prices,
      enabled: form.enabled,
      remark: form.remark,
    });
    ElMessage.success("已保存");
    dialogVisible.value = false;
    await reload();
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "保存失败");
  } finally {
    saving.value = false;
  }
}

async function remove(row) {
  try {
    await ElMessageBox.confirm(
      `删除方案「${row.plan_name}」（${row.months.join("、")}）？删除后这些月份的收益归因将无法计算。`,
      "删除电价方案",
      { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" },
    );
  } catch (e) {
    return;
  }
  try {
    await request.delete(`/api/microgrid-revenue-price-plan/${row.id}`);
    ElMessage.success("已删除");
    await reload();
  } catch (e) {
    ElMessage.error(e.response?.data?.error || "删除失败");
  }
}

onMounted(reload);
</script>

<style scoped>
.rev-price-page {
  padding: 20px 24px 48px;
  min-height: inherit;
  background:
    radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.section-card {
  margin-bottom: 14px;
  border-radius: 12px;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}

.card-head .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #2f6fed;
}

.card-title {
  font-weight: 600;
  color: #1f2d3d;
}

.card-sub {
  font-size: 12px;
  color: #8a97a8;
}

.year-select {
  width: 110px;
  margin-left: auto;
}

.month-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  gap: 8px;
}

.month-chip {
  border: 1px dashed #d7dee8;
  border-radius: 8px;
  padding: 8px 10px;
  background: #fafbfd;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.month-chip.covered {
  border-style: solid;
  border-color: #bfe3cf;
  background: #f2fbf6;
}

.month-num {
  font-size: 12px;
  color: #8a97a8;
}

.month-plan {
  font-size: 13px;
  font-weight: 600;
  color: #1f2d3d;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.month-chip:not(.covered) .month-plan {
  color: #b9c2cf;
  font-weight: 400;
}

.month-tag {
  margin: 0 4px 4px 0;
}

.muted {
  color: #b9c2cf;
}

.month-picker {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  margin-bottom: 6px;
}

.picker-year {
  width: 110px;
}

.month-check-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 4px 8px;
  width: 100%;
}

.month-check-grid .el-checkbox {
  margin-right: 0;
}

.form-tip {
  font-size: 12px;
  color: #8a97a8;
}

.cfg-subhead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 12px 0 8px;
  font-size: 13px;
  font-weight: 600;
  color: #1f2d3d;
}

.cfg-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  border-bottom: 1px dashed #eef2f7;
}

.cfg-empty {
  font-size: 13px;
  color: #b9c2cf;
  padding: 8px 0;
}

.cfg-hint {
  font-size: 12px;
  color: #8a97a8;
  margin-top: 8px;
}
</style>
