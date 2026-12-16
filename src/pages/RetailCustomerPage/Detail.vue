<template>
  <div class="retail-page" v-loading="loading">
    <button class="back-link" @click="goBack">
      <i class="bi bi-arrow-left" />返回客户列表
    </button>

    <template v-if="customer">
      <div class="page-head">
        <div>
          <div class="detail-title">
            <h1 class="page-title">{{ customer.customer_name }}</h1>
            <el-tag
              :type="SIGNED_STATUS_TAGS[customer.signed_status] || 'info'"
              size="small"
              effect="light"
            >
              {{ SIGNED_STATUS_LABELS[customer.signed_status] }}
            </el-tag>
          </div>
          <p class="page-sub">
            电力用户编码：<span class="mono">{{ customer.customer_code }}</span>
          </p>
        </div>
        <div class="page-actions">
          <el-button @click="openEdit">
            <i class="bi bi-pencil" />编辑档案
          </el-button>
          <el-button type="danger" plain @click="handleDelete">
            <i class="bi bi-trash" />删除客户
          </el-button>
        </div>
      </div>

      <el-card shadow="never" class="info-card">
        <template #header>
          <span class="card-title">基本信息</span>
        </template>
        <div class="info-grid">
          <div class="info-item">
            <div class="k">电力用户编码</div>
            <div class="v mono">{{ customer.customer_code }}</div>
          </div>
          <div class="info-item">
            <div class="k">用户类型</div>
            <div class="v">
              {{ USER_TYPE_LABELS[customer.user_type] || customer.user_type }}
            </div>
          </div>
          <div class="info-item">
            <div class="k">是否峰谷</div>
            <div class="v">{{ Number(customer.is_peak_valley) ? "是" : "否" }}</div>
          </div>
          <div v-if="Number(customer.is_peak_valley)" class="info-item">
            <div class="k">地区 / 计量点</div>
            <div class="v">
              {{ PV_REGION_LABELS[customer.pv_region] || customer.pv_region || "—" }}
            </div>
          </div>
          <div class="info-item">
            <div class="k">签约状态</div>
            <div class="v">
              {{ SIGNED_STATUS_LABELS[customer.signed_status] }}
            </div>
          </div>
          <div class="info-item">
            <div class="k">是否有储能</div>
            <div class="v">{{ Number(customer.has_storage) ? "有" : "无" }}</div>
          </div>
          <template v-if="Number(customer.has_storage)">
            <div class="info-item">
              <div class="k">储能容量</div>
              <div class="v">{{ numberUnit(customer.storage_capacity_mwh, "MWh") }}</div>
            </div>
            <div class="info-item">
              <div class="k">储能功率</div>
              <div class="v">{{ numberUnit(customer.storage_power_mw, "MW") }}</div>
            </div>
          </template>
          <div class="info-item">
            <div class="k">是否有光伏</div>
            <div class="v">{{ Number(customer.has_pv) ? "有" : "无" }}</div>
          </div>
          <template v-if="Number(customer.has_pv)">
            <div class="info-item">
              <div class="k">光伏装机容量</div>
              <div class="v">{{ numberUnit(customer.pv_capacity_mw, "MW") }}</div>
            </div>
            <div class="info-item">
              <div class="k">光伏并网类型</div>
              <div class="v">{{ PV_GRID_TYPE_LABELS[customer.pv_grid_type] || "—" }}</div>
            </div>
          </template>
          <div class="info-item">
            <div class="k">创建时间</div>
            <div class="v muted">{{ customer.created_at }}</div>
          </div>
          <div class="info-item">
            <div class="k">最近更新</div>
            <div class="v muted">{{ customer.updated_at }}</div>
          </div>
        </div>
      </el-card>

      <el-card shadow="never" class="usage-card">
        <template #header>
          <div class="card-head">
            <span class="card-title">历史用电数据</span>
            <span class="card-desc">按天存储，每天 24 个小时点</span>
            <div class="card-head-actions">
              <el-button type="primary" size="small" @click="goUpload">
                <i class="bi bi-cloud-upload" />上传数据
              </el-button>
            </div>
          </div>
        </template>
        <UsageTable
          :customer-id="customer.id"
          :refresh-key="refreshKey"
        />
      </el-card>
    </template>

    <CustomerFormDialog
      v-model="dialogVisible"
      :customer="editingCustomer"
      @saved="handleSaved"
    />
  </div>
</template>

<script setup>
import { onMounted, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import CustomerFormDialog from "./components/CustomerFormDialog.vue";
import UsageTable from "./components/UsageTable.vue";
import {
  getCustomer,
  deleteCustomer,
  USER_TYPE_LABELS,
  SIGNED_STATUS_LABELS,
  SIGNED_STATUS_TAGS,
  PV_REGION_LABELS,
  PV_GRID_TYPE_LABELS,
} from "./api";

const route = useRoute();
const router = useRouter();

const loading = ref(false);
const customer = ref(null);
const refreshKey = ref(0);
const dialogVisible = ref(false);
const editingCustomer = ref(null);

const numberUnit = (value, unit) =>
  value === null || value === undefined || value === "" || !Number.isFinite(Number(value))
    ? "—"
    : `${Number(value)} ${unit}`;

const loadCustomer = async () => {
  loading.value = true;
  try {
    const res = await getCustomer(route.params.id);
    customer.value = res.data?.data || null;
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "加载客户详情失败");
    if (error.response?.status === 404) {
      router.replace("/retail-customers");
    }
  } finally {
    loading.value = false;
  }
};

const goBack = () => {
  router.push("/retail-customers");
};

const goUpload = () => {
  router.push({
    path: "/retail-customers/upload",
    query: { customerId: customer.value?.id },
  });
};

const openEdit = () => {
  editingCustomer.value = { ...customer.value };
  dialogVisible.value = true;
};

const handleSaved = () => {
  loadCustomer();
};

const handleDelete = async () => {
  if (!customer.value) return;
  try {
    await ElMessageBox.confirm(
      `确认删除客户「${customer.value.customer_name}」（${customer.value.customer_code}）？该客户已上传 ${Number(
        customer.value.usage_day_count || 0,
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
    await deleteCustomer(customer.value.id);
    ElMessage.success("客户已删除");
    router.replace("/retail-customers");
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "删除客户失败");
  }
};

watch(
  () => route.params.id,
  () => {
    refreshKey.value += 1;
    loadCustomer();
  },
);

onMounted(loadCustomer);
</script>

<style scoped>
.retail-page {
  padding: 20px 24px 48px;
  min-height: inherit;
  background:
    radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.back-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #6b7280;
  font-size: 12.5px;
  margin-bottom: 12px;
  background: none;
  border: none;
  padding: 0;
  cursor: pointer;
}

.back-link:hover {
  color: #2c6fbb;
}

.page-head {
  display: flex;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 16px;
}

.detail-title {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.page-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
  color: #1f2937;
}

.page-sub {
  margin: 5px 0 0;
  font-size: 12.5px;
  color: #6b7280;
}

.page-actions {
  margin-left: auto;
  display: flex;
  gap: 8px;
}

.info-card {
  margin-bottom: 14px;
}

.info-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(140px, 1fr));
  gap: 16px 22px;
}

.info-item .k {
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 4px;
}

.info-item .v {
  color: #1f2937;
  font-weight: 500;
}

.info-item .v.muted {
  color: #6b7280;
  font-weight: 400;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.card-head-actions {
  margin-left: auto;
}

.card-title {
  font-size: 14.5px;
  font-weight: 600;
  color: #1f2937;
}

.card-desc {
  font-size: 12px;
  color: #6b7280;
}

.mono {
  font-variant-numeric: tabular-nums;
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

@media (max-width: 1100px) {
  .info-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
