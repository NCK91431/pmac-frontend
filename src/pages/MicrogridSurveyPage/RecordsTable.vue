<template>
    <div class="records">
        <div v-if="mode === 'all'" class="filters">
            <el-input
                v-model="filters.keyword"
                placeholder="搜索园区 / 城市 / 联系人"
                clearable
                class="filter-input"
                @keyup.enter="reload"
            />
            <el-input
                v-model="filters.city"
                placeholder="城市"
                clearable
                class="filter-input city-input"
                @keyup.enter="reload"
            />
            <el-button type="primary" @click="reload">查询</el-button>
            <el-button @click="resetFilters">重置</el-button>
        </div>

        <div class="table-card">
            <el-table v-loading="loading" :data="rows" stripe>
                <el-table-column prop="park_name" label="园区 / 企业" min-width="180" show-overflow-tooltip />
                <el-table-column prop="city" label="城市" width="100" />
                <el-table-column label="储能 / 光伏" width="170">
                    <template #default="{ row }">
                        {{ formatCapacity(row.storage_kwh, "kWh") }} /
                        {{ formatCapacity(row.pv_kwp, "kWp") }}
                    </template>
                </el-table-column>
                <el-table-column prop="contact_name" label="填写人" width="110" show-overflow-tooltip />
                <el-table-column label="身份" width="130" show-overflow-tooltip>
                    <template #default="{ row }">{{ identityText(row) }}</template>
                </el-table-column>
                <el-table-column prop="created_at" label="提交时间" width="170" />
                <el-table-column label="操作" width="90" fixed="right">
                    <template #default="{ row }">
                        <el-button link type="primary" @click="openDetail(row)">详情</el-button>
                    </template>
                </el-table-column>
            </el-table>

            <div class="pager">
                <el-pagination
                    v-model:current-page="page"
                    :page-size="pageSize"
                    :total="total"
                    layout="total, prev, pager, next"
                    background
                    @current-change="load"
                />
            </div>
        </div>

        <el-drawer v-model="detailVisible" title="问卷详情" size="540px" append-to-body>
            <div v-if="detailRow" class="detail">
                <div class="detail-head">
                    <h3>{{ detailRow.park_name }}</h3>
                    <p>{{ detailRow.city }} · {{ detailRow.created_at }}</p>
                </div>

                <div class="detail-grid">
                    <div><span>储能容量</span><b>{{ formatCapacity(detailRow.storage_kwh, "kWh") }}</b></div>
                    <div><span>光伏容量</span><b>{{ formatCapacity(detailRow.pv_kwp, "kWp") }}</b></div>
                    <div><span>填写人</span><b>{{ detailRow.contact_name }}</b></div>
                    <div><span>联系方式</span><b>{{ detailRow.contact_phone }}</b></div>
                    <div><span>填表方身份</span><b>{{ labelOf("respondent_role", detailRow.respondent_role) }}</b></div>
                    <div><span>身份来源</span><b>{{ identityText(detailRow) }}</b></div>
                </div>

                <div class="detail-answers">
                    <template v-for="section in SECTIONS" :key="section.title">
                        <h4 class="section-title">{{ section.title }}</h4>
                        <template v-for="question in section.questions" :key="question.field">
                            <div
                                v-if="showQuestion(question)"
                                class="answer-item"
                            >
                                <div class="answer-q">
                                    <span class="q-no">{{ question.no }}</span>
                                    {{ question.text }}
                                </div>
                                <div class="answer-value">
                                    {{ labelOf(question.field, detailRow[question.field]) }}
                                </div>
                            </div>
                        </template>
                    </template>
                </div>
            </div>
        </el-drawer>
    </div>
</template>

<script setup>
import { reactive, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import { fetchAllSurveys, fetchMySurveys } from "./api";
import { identityParams } from "./identity";
import { SECTIONS, labelOf } from "./options";

const props = defineProps({
    mode: { type: String, default: "mine" },
    refreshKey: { type: Number, default: 0 },
});

const rows = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = 10;
const loading = ref(false);
const filters = reactive({ keyword: "", city: "" });

const detailVisible = ref(false);
const detailRow = ref(null);

function formatCapacity(value, unit) {
    if (value === null || value === undefined || value === "") return "—";
    return `${Number(value)} ${unit}`;
}

function identityText(row) {
    if (row.wx_nickname) return `微信：${row.wx_nickname}`;
    if (row.user_id) return "登录用户";
    return "匿名";
}

function showQuestion(question) {
    if (question.field === "q5_pv_export") {
        return detailRow.value?.q5_pv_export !== null && detailRow.value?.q5_pv_export !== undefined;
    }
    return true;
}

async function load() {
    loading.value = true;
    try {
        const params = {
            page: page.value,
            pageSize,
            ...(props.mode === "mine"
                ? identityParams()
                : { keyword: filters.keyword, city: filters.city }),
        };
        const res = props.mode === "mine" ? await fetchMySurveys(params) : await fetchAllSurveys(params);
        const data = (res.data && res.data.data) || {};
        rows.value = data.items || [];
        total.value = Number(data.total || 0);
    } catch (error) {
        rows.value = [];
        total.value = 0;
        const message =
            error.response && error.response.data && error.response.data.error
                ? error.response.data.error
                : "记录加载失败";
        ElMessage.error(message);
    } finally {
        loading.value = false;
    }
}

function reload() {
    page.value = 1;
    load();
}

function resetFilters() {
    filters.keyword = "";
    filters.city = "";
    reload();
}

function openDetail(row) {
    detailRow.value = row;
    detailVisible.value = true;
}

watch(
    () => props.refreshKey,
    () => {
        page.value = 1;
        load();
    },
    { immediate: true }
);
</script>

<style scoped>
.records {
    display: flex;
    flex-direction: column;
    gap: 14px;
}

.filters {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
}

.filter-input {
    width: 240px;
}

.city-input {
    width: 150px;
}

.table-card {
    padding: 6px 14px 14px;
    border-radius: 16px;
    background: #ffffff;
    border: 1px solid #e6eef8;
    box-shadow: 0 12px 28px -24px rgba(19, 41, 75, 0.4);
}

.pager {
    display: flex;
    justify-content: flex-end;
    padding-top: 12px;
}

.detail {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding-bottom: 24px;
}

.detail-head h3 {
    margin: 0 0 6px;
    font-size: 18px;
    color: #13294b;
}

.detail-head p {
    margin: 0;
    font-size: 12.5px;
    color: #8a9bb0;
}

.detail-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    padding: 14px 16px;
    border-radius: 12px;
    background: #f7fbff;
    border: 1px solid #e6eef8;
}

.detail-grid > div {
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.detail-grid span {
    font-size: 12px;
    color: #8a9bb0;
}

.detail-grid b {
    font-size: 13.5px;
    color: #1e3a5f;
    font-weight: 600;
}

.section-title {
    margin: 14px 0 8px;
    font-size: 14px;
    color: #2f6fd0;
}

.answer-item {
    padding: 10px 0;
    border-bottom: 1px dashed #e6eef8;
}

.answer-q {
    font-size: 13.5px;
    color: #1e3a5f;
    line-height: 1.6;
    margin-bottom: 6px;
}

.answer-q .q-no {
    display: inline-block;
    margin-right: 6px;
    padding: 0 6px;
    border-radius: 5px;
    background: #eef6ff;
    color: #2f6fd0;
    font-size: 11px;
    font-weight: 700;
}

.answer-value {
    font-size: 13px;
    color: #475569;
    padding-left: 10px;
    border-left: 2px solid #dbeafe;
}

@media (max-width: 768px) {
    .filter-input,
    .city-input {
        width: 100%;
    }
    .detail-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
