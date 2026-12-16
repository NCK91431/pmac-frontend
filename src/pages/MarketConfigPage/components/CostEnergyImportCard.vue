<template>
    <el-card shadow="never" class="section-card">
        <template #header>
            <div class="card-head">
                <span class="card-title">成本侧电量明细</span>
                <el-tag type="info" size="small" effect="light">原始数据</el-tag>
                <span class="card-desc">
                    选择年份后整年上传；已上传年份需先删除整年才能重新上传
                </span>
            </div>
        </template>

        <div class="cost-toolbar">
            <span class="toolbar-note">导入年份</span>
            <el-select v-model="year" style="width: 110px" @change="handleYearChange">
                <el-option
                    v-for="item in yearOptions"
                    :key="item"
                    :label="`${item} 年`"
                    :value="item"
                />
            </el-select>

            <template v-if="!hasData">
                <el-upload
                    ref="uploadRef"
                    class="cost-upload"
                    drag
                    :auto-upload="false"
                    :show-file-list="false"
                    :limit="1"
                    accept=".xlsx,.xls"
                    :on-change="handleFileChange"
                    :on-exceed="handleExceed"
                >
                    <div class="upload-inner">
                        <i class="bi bi-file-earmark-excel upload-icon" />
                        <span>{{ file ? file.name : "点击或拖拽上传 Excel（.xlsx / .xls，≤10MB）" }}</span>
                    </div>
                </el-upload>
                <el-button
                    type="primary"
                    :loading="importing"
                    :disabled="!file"
                    @click="handleImport"
                >
                    <i class="bi bi-cloud-arrow-up" />导入
                </el-button>
            </template>

            <template v-else>
                <span class="panel-status">
                    已导入 <b>{{ status.days }}</b> / {{ status.expected_days }} 天
                    <template v-if="status.rows"> · {{ status.rows }} 行</template>
                    <template v-if="status.imported_at"> · {{ status.imported_at }}</template>
                </span>
                <el-button type="danger" plain :loading="importing" @click="handleDeleteYear">
                    <i class="bi bi-trash" />删除整年数据
                </el-button>
            </template>
        </div>

        <el-alert
            v-if="errors.length"
            class="import-alert"
            type="error"
            :closable="false"
            show-icon
            title="Excel 校验未通过"
        >
            <div v-for="(item, index) in errors" :key="index" class="error-line">
                {{ item.row ? `第 ${item.row} 行：` : "" }}{{ item.message }}
            </div>
        </el-alert>

        <div v-if="hasData" class="preview-block">
            <div class="preview-head">
                <span class="preview-title">已导入数据预览（按原表格）</span>
                <el-select
                    v-model="month"
                    size="small"
                    style="width: 150px"
                    @change="loadPreview"
                >
                    <el-option
                        v-for="item in monthOptions"
                        :key="item.month"
                        :label="item.label"
                        :value="item.month"
                    />
                </el-select>
                <el-tag type="info" size="small" effect="plain">
                    本月 {{ previewRows.length }} 行
                </el-tag>
            </div>
            <div v-loading="previewLoading" class="preview-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th class="date-col">日期</th>
                            <th class="category-col">类型</th>
                            <th v-for="hour in 24" :key="hour">{{ hour - 1 }}时</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="row in previewRows" :key="`${row.date}-${row.category}`">
                            <td class="date-col">{{ row.date }}</td>
                            <td class="category-col">
                                {{ CATEGORY_LABELS[row.category] || row.category }}
                            </td>
                            <td v-for="(value, hour) in row.hours" :key="hour" class="num-cell">
                                {{ formatValue(row.category, value) }}
                            </td>
                        </tr>
                        <tr v-if="!previewRows.length">
                            <td :colspan="26" class="empty-cell">该月暂无数据</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
        <div v-if="hasData" class="preview-block">
            <div class="preview-head">
                <span class="preview-title">电能量价格（原值 × 4/3）</span>
                <el-tag type="warning" size="small" effect="plain">× 4/3</el-tag>
                <el-tag type="info" size="small" effect="plain">
                    本月 {{ priceRows.length }} 行
                </el-tag>
            </div>
            <div v-loading="previewLoading" class="preview-table-wrap">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th class="date-col">日期</th>
                            <th v-for="hour in 24" :key="hour">{{ hour - 1 }}时</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="row in priceRows" :key="row.date">
                            <td class="date-col">{{ row.date }}</td>
                            <td v-for="(value, hour) in row.hours" :key="hour" class="num-cell">
                                {{ formatPrice(value) }}
                            </td>
                        </tr>
                        <tr v-if="!priceRows.length">
                            <td :colspan="25" class="empty-cell">该月暂无价格数据</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </el-card>
</template>

<script setup>
import { computed, onMounted, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import {
    getCostEnergyStatus,
    getCostEnergyCoverage,
    getCostEnergyList,
    importCostEnergyFile,
    deleteCostEnergyYear,
} from "../api";
import { useSigningConfigStore } from "@/store/signingConfig";
import { resolveCurveYearRange } from "@/utils/yearRange";

const CATEGORY_LABELS = { contract: "合约电量", price: "电能量价格" };

const configStore = useSigningConfigStore();
const yearOptions = computed(() => resolveCurveYearRange(configStore.signingParams).options);
const year = ref(null);
const uploadRef = ref(null);
const file = ref(null);
const importing = ref(false);
const errors = ref([]);
const status = ref({ days: 0, rows: 0, expected_days: 365, imported_at: "" });
const coverage = ref([]);
const month = ref(null);
const previewRows = ref([]);
const previewLoading = ref(false);

const hasData = computed(() => Number(status.value.days) > 0);

const monthOptions = computed(() =>
    coverage.value.map((item) => ({
        month: item.month,
        label: `${item.month}月 ${item.days}/${item.expected}${item.days >= item.expected ? " ✓" : ""}`,
    })),
);

// 合约电量保留 3 位、电能量价格保留 2 位，与源表一致
const formatValue = (category, value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return "—";
    return category === "price" ? number.toFixed(2) : number.toFixed(3);
};

// 电能量价格换算：原值 × 4/3
const PRICE_FACTOR = 4 / 3;

const priceRows = computed(() => previewRows.value.filter((row) => row.category === "price"));

const formatPrice = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return "—";
    return String(Math.round(number * PRICE_FACTOR));
};

const loadStatus = async () => {
    try {
        const res = await getCostEnergyStatus(year.value);
        const data = res.data?.data || {};
        status.value = {
            days: Number(data.days || 0),
            rows: Number(data.rows || 0),
            expected_days: Number(data.expected_days || 365),
            imported_at: data.imported_at || "",
        };
    } catch (error) {
        ElMessage.error(error?.response?.data?.error || "加载成本侧电量明细状态失败");
    }
};

const loadCoverage = async () => {
    try {
        const res = await getCostEnergyCoverage(year.value);
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        coverage.value = list.map((item) => ({
            month: Number(item.month),
            days: Number(item.days || 0),
            expected: Number(item.expected || 0),
        }));
    } catch (error) {
        coverage.value = [];
        ElMessage.error(error?.response?.data?.error || "加载按月覆盖情况失败");
    }
};

const loadPreview = async () => {
    if (!month.value) {
        previewRows.value = [];
        return;
    }
    previewLoading.value = true;
    try {
        const res = await getCostEnergyList(year.value, month.value);
        const items = res.data?.data?.items;
        previewRows.value = Array.isArray(items) ? items : [];
    } catch (error) {
        previewRows.value = [];
        ElMessage.error(error?.response?.data?.error || "加载成本侧电量明细失败");
    } finally {
        previewLoading.value = false;
    }
};

// 默认选中最后一个有数据的月份
const pickDefaultMonth = () => {
    const withData = coverage.value.filter((item) => item.days > 0);
    if (withData.length) return withData[withData.length - 1].month;
    return coverage.value.length ? coverage.value[0].month : 1;
};

const refresh = async () => {
    await Promise.all([loadStatus(), loadCoverage()]);
    if (hasData.value) {
        month.value = pickDefaultMonth();
        await loadPreview();
    } else {
        month.value = null;
        previewRows.value = [];
    }
};

const handleYearChange = async () => {
    file.value = null;
    uploadRef.value?.clearFiles();
    errors.value = [];
    await refresh();
};

const handleFileChange = (uploadFile) => {
    errors.value = [];
    file.value = uploadFile.raw || null;
};

const handleExceed = (files) => {
    uploadRef.value?.clearFiles();
    const raw = files[0];
    uploadRef.value?.handleStart(raw);
    file.value = raw;
};

const handleImport = async () => {
    if (!file.value) return;
    if (hasData.value) {
        ElMessage.warning("该年份已有数据，如需更换请先删除整年数据");
        return;
    }
    errors.value = [];
    importing.value = true;
    try {
        const res = await importCostEnergyFile(year.value, file.value);
        const data = res.data?.data || {};
        ElMessage.success(
            `导入成功：${data.year || year.value} 年 ${data.days || 0} 天 / ${data.rows || 0} 行`
        );
        file.value = null;
        uploadRef.value?.clearFiles();
        await refresh();
    } catch (error) {
        const payload = error.response?.data;
        if (payload?.errors?.length) {
            errors.value = payload.errors;
            ElMessage.error(payload.error || "Excel 校验未通过");
        } else {
            ElMessage.error(payload?.error || "导入失败");
        }
    } finally {
        importing.value = false;
    }
};

const handleDeleteYear = async () => {
    try {
        await ElMessageBox.confirm(
            `确认删除 ${year.value} 年的成本侧电量明细？删除后可重新上传。`,
            "删除整年数据",
            { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" }
        );
    } catch {
        return;
    }
    importing.value = true;
    try {
        await deleteCostEnergyYear(year.value);
        ElMessage.success("整年数据已删除");
        await refresh();
    } catch (error) {
        ElMessage.error(error?.response?.data?.error || "删除失败");
    } finally {
        importing.value = false;
    }
};

const bootstrap = async () => {
    await configStore.loadSigningParams().catch(() => {});
    const options = yearOptions.value;
    if (!options.length) return;
    // 默认优先落 2027（当前成本侧数据年份），否则取年份范围第一项
    year.value = options.includes(2027) ? 2027 : options[0];
    await refresh();
};

onMounted(bootstrap);
</script>

<style scoped>
.card-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
}

.cost-toolbar {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
}

.toolbar-note {
    font-size: 11.5px;
    color: #64748b;
}

.cost-upload {
    flex: 1;
    min-width: 260px;
}

.cost-upload :deep(.el-upload),
.cost-upload :deep(.el-upload-dragger) {
    width: 100%;
}

.cost-upload :deep(.el-upload-dragger) {
    padding: 10px;
    border-radius: 9px;
    background: #f8fafc;
}

.upload-inner {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-size: 12.5px;
    color: #475569;
}

.upload-icon {
    font-size: 18px;
    color: #2563eb;
}

.panel-status {
    font-size: 11.5px;
    color: #475569;
}

.panel-status b {
    color: #0f172a;
}

.import-alert {
    margin-top: 10px;
}

.error-line {
    font-size: 12px;
    line-height: 1.7;
}

.preview-block {
    margin-top: 14px;
    padding-top: 12px;
    border-top: 1px dashed #e2e8f0;
}

.preview-head {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
    margin-bottom: 8px;
}

.preview-title {
    font-size: 12.5px;
    font-weight: 600;
    color: #334155;
}

.preview-table-wrap {
    max-height: 420px;
    overflow: auto;
    border: 1px solid #eef2f7;
    border-radius: 9px;
}

.data-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
}

.data-table th,
.data-table td {
    padding: 5px 7px;
    text-align: right;
    white-space: nowrap;
    border-bottom: 1px solid #eef2f7;
    font-variant-numeric: tabular-nums;
}

.data-table thead th {
    position: sticky;
    top: 0;
    z-index: 1;
    font-weight: 600;
    color: #64748b;
    background: #f8fafc;
}

.data-table .date-col {
    position: sticky;
    left: 0;
    z-index: 2;
    text-align: left;
    background: #fff;
}

.data-table thead .date-col {
    z-index: 3;
    background: #f8fafc;
}

.data-table .category-col {
    text-align: left;
    color: #334155;
}

.empty-cell {
    text-align: center;
    color: #9aa5b5;
    padding: 18px 0;
}
</style>
