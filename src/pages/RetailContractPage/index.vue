<template>
  <div class="retail-contract-page">
    <PageHeader
      title="合同列表"
      subtitle="已签约售电客户的零售交易合同（附件一识别结果）"
      icon="bi bi-file-earmark-text"
    >
      <template #actions>
        <el-button type="primary" @click="goUpload">
          <i class="bi bi-cloud-arrow-up" />上传合同
        </el-button>
      </template>
    </PageHeader>

    <el-card shadow="never" class="filter-card">
      <div class="filters">
        <div class="field">
          <label>关键字</label>
          <el-input
            v-model="filters.keyword"
            placeholder="搜索电力用户编码 / 企业名称"
            clearable
            style="width: 280px"
            @keyup.enter="handleSearch"
            @clear="handleSearch"
          >
            <template #prefix>
              <i class="bi bi-search" />
            </template>
          </el-input>
        </div>
        <div class="field">
          <label>合同年份</label>
          <el-select
            v-model="filters.year"
            placeholder="全部年份"
            clearable
            style="width: 160px"
            @change="handleSearch"
          >
            <el-option
              v-for="item in yearOptions"
              :key="item"
              :label="`${item} 年`"
              :value="item"
            />
          </el-select>
        </div>
        <el-button @click="handleSearch">
          <i class="bi bi-arrow-repeat" />查询
        </el-button>
      </div>
    </el-card>

    <el-card shadow="never">
      <el-table
        v-loading="loading"
        :data="rows"
        border
        stripe
        style="width: 100%"
      >
        <el-table-column prop="customer_name" label="甲方企业名称" min-width="200" show-overflow-tooltip />
        <el-table-column prop="customer_code" label="电力用户编码" width="130" />
        <el-table-column prop="seller_name" label="乙方企业名称" min-width="200" show-overflow-tooltip />
        <el-table-column label="合同有效期" width="200">
          <template #default="{ row }">
            {{ row.valid_from }} ~ {{ row.valid_to }}
          </template>
        </el-table-column>
        <el-table-column prop="package_mode" label="套餐模式" min-width="200" show-overflow-tooltip />
        <el-table-column label="价格占比（固定/月度/现货）" width="220">
          <template #default="{ row }">
            {{ formatRatio(row.fixed_ratio) }} / {{ formatRatio(row.linked_month_ratio) }} /
            {{ formatRatio(row.linked_spot_ratio) }}
          </template>
        </el-table-column>
        <el-table-column prop="uploaded_by_name" label="上传人" width="120" />
        <el-table-column label="上传时间" width="170">
          <template #default="{ row }">{{ row.created_at }}</template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button link type="primary" size="small" @click="handleView(row)">
              查看
            </el-button>
            <el-button link type="primary" size="small" @click="handleOpenFile(row)">
              原合同
            </el-button>
            <el-button link type="danger" size="small" @click="handleDelete(row)">
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination-bar">
        <el-pagination
          v-model:current-page="page"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="total"
          layout="total, prev, pager, next, sizes"
          background
          @current-change="loadContracts"
          @size-change="handleSearch"
        />
      </div>
    </el-card>

    <ContractDetailDrawer
      v-model="drawerVisible"
      :contract="currentContract"
      :loading="detailLoading"
      @open-file="handleOpenCurrentFile"
    />
  </div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import PageHeader from "@/components/PageHeader.vue";
import ContractDetailDrawer from "./components/ContractDetailDrawer.vue";
import { listContracts, getContract, removeContract, openContractFile } from "./api";

const router = useRouter();

const loading = ref(false);
const rows = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);

const filters = reactive({ keyword: "", year: "" });

const drawerVisible = ref(false);
const detailLoading = ref(false);
const currentContract = ref(null);

const yearOptions = computed(() => {
    const now = new Date().getFullYear();
    return [now + 1, now, now - 1, now - 2];
});

const formatRatio = (value) =>
    value === null || value === undefined ? "-" : `${value}%`;

const loadContracts = async () => {
    loading.value = true;
    try {
        const res = await listContracts({
            keyword: filters.keyword.trim() || undefined,
            year: filters.year || undefined,
            page: page.value,
            page_size: pageSize.value,
        });
        const data = res.data?.data || {};
        rows.value = data.items || [];
        total.value = Number(data.total || 0);
    } catch (error) {
        ElMessage.error(error.response?.data?.error || "加载合同列表失败");
    } finally {
        loading.value = false;
    }
};

const handleSearch = () => {
    if (page.value !== 1) page.value = 1;
    else loadContracts();
};

const goUpload = () => router.push("/retail-contracts/upload");

const handleView = async (row) => {
    drawerVisible.value = true;
    detailLoading.value = true;
    currentContract.value = null;
    try {
        const res = await getContract(row.id);
        currentContract.value = res.data?.data || null;
    } catch (error) {
        ElMessage.error(error.response?.data?.error || "加载合同详情失败");
        drawerVisible.value = false;
    } finally {
        detailLoading.value = false;
    }
};

const handleOpenFile = async (row) => {
    try {
        await openContractFile(row.id);
    } catch (error) {
        ElMessage.error(error.response?.data?.error || "打开原合同失败");
    }
};

const handleOpenCurrentFile = () => {
    if (currentContract.value?.id) handleOpenFile(currentContract.value);
};

const handleDelete = async (row) => {
    try {
        await ElMessageBox.confirm(
            `确认删除「${row.customer_name}」${row.valid_from} ~ ${row.valid_to} 的合同？删除后不可恢复。`,
            "删除合同",
            { type: "warning", confirmButtonText: "删除", cancelButtonText: "取消" }
        );
    } catch (error) {
        return;
    }

    try {
        await removeContract(row.id);
        ElMessage.success("已删除");
        loadContracts();
    } catch (error) {
        ElMessage.error(error.response?.data?.error || "删除合同失败");
    }
};

onMounted(loadContracts);
</script>

<style scoped>
.retail-contract-page {
    padding: 16px;
}
.filter-card {
    margin-bottom: 16px;
}
.filters {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    align-items: flex-end;
}
.field {
    display: flex;
    flex-direction: column;
    gap: 6px;
}
.field label {
    font-size: 12px;
    color: #909399;
}
.pagination-bar {
    display: flex;
    justify-content: flex-end;
    margin-top: 16px;
}
</style>
