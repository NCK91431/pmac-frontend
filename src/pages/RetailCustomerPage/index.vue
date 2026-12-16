<template>
  <div class="retail-page">
    <PageHeader
      title="客户列表"
      subtitle="维护售电客户档案与历史用电数据"
      icon="bi bi-people"
    >
      <template #actions>
        <el-button @click="openPull">
          <i class="bi bi-arrow-repeat" />拉取已签约客户
        </el-button>
        <el-button type="primary" @click="openCreate">
          <i class="bi bi-plus-lg" />新建客户
        </el-button>
      </template>
    </PageHeader>

    <el-card shadow="never" class="filter-card">
      <div class="filters">
        <div class="field">
          <label>关键字</label>
          <el-input
            v-model="filters.keyword"
            placeholder="搜索电力用户编码 / 名称"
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
          <label>用户类型</label>
          <el-select
            v-model="filters.user_type"
            placeholder="全部类型"
            clearable
            style="width: 160px"
          >
            <el-option
              v-for="item in USER_TYPE_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
        <div class="field">
          <label>签约状态</label>
          <el-select
            v-model="filters.signed_status"
            placeholder="全部状态"
            clearable
            style="width: 160px"
          >
            <el-option
              v-for="item in SIGNED_STATUS_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </div>
        <div class="filter-actions">
          <el-button type="primary" @click="handleSearch">查询</el-button>
          <el-button @click="handleReset">
            <i class="bi bi-arrow-counterclockwise" />重置
          </el-button>
        </div>
      </div>
    </el-card>

    <el-card shadow="never" class="table-card">
      <template #header>
        <div class="card-head">
          <span class="card-title">客户档案</span>
          <span class="card-desc">共 {{ total }} 位客户</span>
        </div>
      </template>

      <el-table
        v-loading="loading"
        :data="rows"
        size="small"
        empty-text="暂无客户档案"
      >
        <el-table-column
          prop="customer_code"
          label="电力用户编码"
          width="132"
        />
        <el-table-column
          prop="customer_name"
          label="电力用户名称"
          min-width="220"
          show-overflow-tooltip
        />
        <el-table-column label="用户类型" width="104">
          <template #default="{ row }">
            {{ USER_TYPE_LABELS[row.user_type] || row.user_type }}
          </template>
        </el-table-column>
        <el-table-column label="是否峰谷" width="96">
          <template #default="{ row }">
            {{ Number(row.is_peak_valley) ? "是" : "否" }}
          </template>
        </el-table-column>
        <el-table-column label="地区/计量点" width="122">
          <template #default="{ row }">
            {{
              Number(row.is_peak_valley)
                ? PV_REGION_LABELS[row.pv_region] || row.pv_region || "—"
                : "—"
            }}
          </template>
        </el-table-column>
        <el-table-column label="签约状态" width="110">
          <template #default="{ row }">
            <el-tag
              :type="SIGNED_STATUS_TAGS[row.signed_status] || 'info'"
              size="small"
              effect="light"
            >
              {{ SIGNED_STATUS_LABELS[row.signed_status] || row.signed_status }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="已上传天数" width="118" align="right">
          <template #default="{ row }">
            {{ Number(row.usage_day_count || 0) }} 天
          </template>
        </el-table-column>
        <el-table-column label="最近数据日期" width="132">
          <template #default="{ row }">
            <span v-if="row.latest_usage_date">{{
              row.latest_usage_date
            }}</span>
            <span v-else class="muted">—</span>
          </template>
        </el-table-column>
        <el-table-column label="合计电量Mwh" width="140" align="right">
          <template #default="{ row }">
            {{ formatTotal(row.total_mwh) }}
          </template>
        </el-table-column>
        <el-table-column label="更新时间" width="182">
          <template #default="{ row }">
            <span class="muted">{{ row.updated_at }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="220" align="right" fixed="right">
          <template #default="{ row }">
            <el-button
              link
              type="primary"
              size="small"
              @click="handleView(row)"
            >
              查看
            </el-button>
            <el-button
              link
              type="primary"
              size="small"
              @click="handleUpload(row)"
            >
              上传数据
            </el-button>
            <el-button link type="primary" size="small" @click="openEdit(row)">
              编辑
            </el-button>
            <el-button
              link
              type="danger"
              size="small"
              @click="handleDelete(row)"
            >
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
        />
      </div>
    </el-card>

    <PullSignedCustomersDialog v-model="pullVisible" @pulled="loadCustomers" />

    <CustomerFormDialog
      v-model="dialogVisible"
      :customer="editingCustomer"
      @saved="handleSaved"
    />
  </div>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import CustomerFormDialog from "./components/CustomerFormDialog.vue";
import PullSignedCustomersDialog from "./components/PullSignedCustomersDialog.vue";
import PageHeader from "@/components/PageHeader.vue";
import {
  listCustomers,
  deleteCustomer,
  USER_TYPE_OPTIONS,
  USER_TYPE_LABELS,
  PV_REGION_LABELS,
  SIGNED_STATUS_OPTIONS,
  SIGNED_STATUS_LABELS,
  SIGNED_STATUS_TAGS,
} from "./api";

const router = useRouter();

const loading = ref(false);
const rows = ref([]);
const total = ref(0);
const page = ref(1);
const pageSize = ref(20);

const filters = reactive({
  keyword: "",
  user_type: "",
  signed_status: "",
});

const dialogVisible = ref(false);
const editingCustomer = ref(null);
const pullVisible = ref(false);

const openPull = () => {
  pullVisible.value = true;
};

const formatTotal = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "0.00";
};

const loadCustomers = async () => {
  loading.value = true;
  try {
    const res = await listCustomers({
      keyword: filters.keyword.trim(),
      user_type: filters.user_type || undefined,
      signed_status: filters.signed_status || undefined,
      page: page.value,
      page_size: pageSize.value,
    });
    const data = res.data?.data || {};
    rows.value = data.items || [];
    total.value = Number(data.total || 0);
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "加载客户列表失败");
  } finally {
    loading.value = false;
  }
};

const handleSearch = () => {
  if (page.value !== 1) {
    page.value = 1;
  } else {
    loadCustomers();
  }
};

const handleReset = () => {
  filters.keyword = "";
  filters.user_type = "";
  filters.signed_status = "";
  handleSearch();
};

const openCreate = () => {
  editingCustomer.value = null;
  dialogVisible.value = true;
};

const openEdit = (row) => {
  editingCustomer.value = { ...row };
  dialogVisible.value = true;
};

const handleView = (row) => {
  router.push(`/retail-customers/${row.id}`);
};

const handleUpload = (row) => {
  router.push({
    path: "/retail-customers/upload",
    query: { customerId: row.id },
  });
};

const handleDelete = async (row) => {
  try {
    await ElMessageBox.confirm(
      `确认删除客户「${row.customer_name}」（${row.customer_code}）？该客户已上传 ${Number(
        row.usage_day_count || 0,
      )} 天数据，将一并删除且不可恢复。`,
      "删除客户",
      {
        type: "warning",
        confirmButtonText: "删除",
        cancelButtonText: "取消",
        confirmButtonClass: "el-button--danger",
      },
    );
  } catch (error) {
    return;
  }

  try {
    await deleteCustomer(row.id);
    ElMessage.success("客户已删除");
    if (rows.value.length === 1 && page.value > 1) {
      page.value -= 1;
    } else {
      loadCustomers();
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "删除客户失败");
  }
};

const handleSaved = () => {
  loadCustomers();
};

watch(page, () => loadCustomers());

watch(pageSize, () => {
  if (page.value !== 1) {
    page.value = 1;
  } else {
    loadCustomers();
  }
});

onMounted(loadCustomers);
</script>

<style scoped>
.retail-page {
  padding: 20px 24px 48px;
  min-height: inherit;
  background:
    radial-gradient(
      900px 340px at 0% 0%,
      rgba(219, 234, 254, 0.6),
      rgba(219, 234, 254, 0) 70%
    ),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.filter-card {
  margin-bottom: 14px;
}

.table-card {
  --el-table-header-bg-color: #f7f9fc;
  --el-table-header-text-color: #64748b;
  --el-table-row-hover-bg-color: #f8fbff;
  --el-table-border-color: #eef2f7;
  --el-table-text-color: #374151;
}

.table-card :deep(.el-table) {
  font-size: 15px;
}

.table-card :deep(.el-table th.el-table__cell) {
  font-size: 14px;
  font-weight: 600;
}

.table-card :deep(.el-table td.el-table__cell) {
  padding: 11px 0;
}

.table-card :deep(.el-table .cell) {
  line-height: 1.6;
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

.field > label {
  font-size: 13.5px;
  color: #6b7280;
}

.filter-actions {
  display: flex;
  gap: 8px;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.card-title {
  font-size: 16px;
  font-weight: 600;
  color: #1f2937;
}

.card-desc {
  font-size: 13px;
  color: #6b7280;
}

.pagination-bar {
  display: flex;
  justify-content: flex-end;
  padding-top: 14px;
}

.muted {
  color: #94a3b8;
}

.bi {
  margin-right: 4px;
}

:deep(.el-card) {
  border: 1px solid #dfe7f1;
  border-radius: 12px;
  box-shadow:
    0 1px 2px rgba(15, 23, 42, 0.05),
    0 8px 24px -12px rgba(15, 23, 42, 0.18);
}

:deep(.el-card__header) {
  padding: 13px 18px;
  background: linear-gradient(180deg, #fbfcfe 0%, #f7f9fc 100%);
  border-bottom: 1px solid #edf1f6;
}
</style>
