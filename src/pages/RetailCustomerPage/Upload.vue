<template>
  <div class="retail-page">
    <PageHeader
      title="数据上传"
      subtitle="选择客户并导入历史用电数据"
      icon="bi bi-cloud-arrow-up"
    />

    <el-card shadow="never" class="step-card">
      <div class="step-head">
        <span class="step-no">1</span>
        <div>
          <div class="step-title">选择客户</div>
          <div class="step-desc">先选择要上传数据的售电客户</div>
        </div>
      </div>
      <div class="step-body">
        <el-select
          v-model="selectedCustomerId"
          filterable
          remote
          clearable
          :remote-method="searchCustomers"
          :loading="customerLoading"
          placeholder="输入编码或名称搜索客户"
          style="width: 100%"
          @change="handleCustomerChange"
          @visible-change="handleSelectVisible"
        >
          <el-option
            v-for="item in customerOptions"
            :key="item.id"
            :label="`${item.customer_name}（${item.customer_code}）`"
            :value="item.id"
          >
            <div class="option-row">
              <span class="option-name">{{ item.customer_name }}</span>
              <span class="option-code mono">{{ item.customer_code }}</span>
            </div>
          </el-option>
        </el-select>

        <div v-if="selectedCustomer" class="customer-card">
          <div class="cc-main">
            <div class="cc-name">{{ selectedCustomer.customer_name }}</div>
            <div class="cc-code mono">{{ selectedCustomer.customer_code }}</div>
          </div>
          <div class="cc-tags">
            <span class="tag tag-slate">
              {{
                USER_TYPE_LABELS[selectedCustomer.user_type] ||
                selectedCustomer.user_type
              }}
            </span>
            <span class="tag tag-slate">
              峰谷：{{ Number(selectedCustomer.is_peak_valley) ? "是" : "否" }}
            </span>
            <span
              class="tag"
              :class="
                selectedCustomer.signed_status === 'signed'
                  ? 'tag-green'
                  : 'tag-gray'
              "
            >
              {{ SIGNED_STATUS_LABELS[selectedCustomer.signed_status] }}
            </span>
          </div>
          <div class="cc-stats">
            <span>已上传 <b>{{ selectedCustomer.usage_day_count || 0 }}</b> 天</span>
            <span class="divider" />
            <span>
              最近日期
              <b>{{ selectedCustomer.latest_usage_date || "—" }}</b>
            </span>
          </div>
        </div>
      </div>
    </el-card>

    <el-card v-if="selectedCustomer" shadow="never" class="step-card">
      <div class="step-head">
        <span class="step-no">2</span>
        <div>
          <div class="step-title">选择文件格式</div>
          <div class="step-desc">
            文件表头必须与所选模板一致，否则校验不通过
          </div>
        </div>
      </div>
      <div class="step-body">
        <div class="format-grid">
          <div
            v-for="item in FORMAT_OPTIONS"
            :key="item.value"
            class="format-card"
            :class="{ active: format === item.value }"
            @click="handleFormatChange(item.value)"
          >
            <div class="format-radio">
              <span class="dot" />
            </div>
            <i :class="`bi ${item.icon}`" class="format-icon" />
            <div class="format-main">
              <div class="format-label">{{ item.label }}</div>
              <div class="format-desc">{{ item.desc }}</div>
              <div class="format-cols">{{ item.cols }}</div>
            </div>
          </div>
        </div>
      </div>
    </el-card>

    <el-card v-if="selectedCustomer" shadow="never" class="step-card">
      <div class="step-head">
        <span class="step-no">3</span>
        <div>
          <div class="step-title">上传并校验</div>
          <div class="step-desc">
            可一次选择多个文件逐个校验，通过后可批量导入，校验结果 30 分钟内有效
          </div>
        </div>
      </div>
      <div class="step-body">
        <div
          class="dropzone"
          :class="{ dragover }"
          @click="pickFile"
          @dragover.prevent="dragover = true"
          @dragleave.prevent="dragover = false"
          @drop.prevent="handleDrop"
        >
          <input
            ref="fileInput"
            type="file"
            accept=".xlsx,.xls"
            class="file-input"
            multiple
            @change="handleFileChange"
          />
          <i
            class="bi dz-icon"
            :class="files.length ? 'bi-file-earmark-excel' : 'bi-cloud-arrow-up'"
          />
          <template v-if="files.length">
            <div class="dz-title">已选择 {{ files.length }} 个文件</div>
            <div class="dz-hint">点击继续添加，支持一次选择多个 Excel 文件</div>
          </template>
          <template v-else>
            <div class="dz-title">点击或拖拽 Excel 文件到此处</div>
            <div class="dz-hint">
              支持 .xlsx / .xls，单个文件不超过 10MB，可多选
            </div>
          </template>
        </div>

        <div v-if="files.length" class="file-list">
          <div
            v-for="item in files"
            :key="item.id"
            class="file-item"
            :class="`is-${item.status}`"
          >
            <div class="file-row">
              <i class="bi bi-file-earmark-excel file-icon" />
              <div class="file-main">
                <div class="file-name">{{ item.name }}</div>
                <div class="file-meta">
                  {{ formatFileSize(item.size) }}
                  <span v-if="item.message"> · {{ item.message }}</span>
                </div>
              </div>
              <span class="file-status" :class="`is-${item.status}`">
                {{ STATUS_LABELS[item.status] }}
              </span>
              <button
                type="button"
                class="file-remove"
                :disabled="
                  item.status === 'validating' || item.status === 'importing'
                "
                @click.stop="removeFile(item.id)"
              >
                <i class="bi bi-x-lg" />
              </button>
            </div>

            <div v-if="item.result" class="file-result">
              <template v-if="item.result.valid">
                <div class="file-summary">
                  共 {{ item.result.summary?.day_count || 0 }} 天 /
                  {{ item.result.summary?.row_count || 0 }} 条小时记录 ·
                  合计 {{ formatTotal(item.result.summary?.total_mwh) }} 兆瓦时
                  <span class="file-range">
                    {{ item.result.summary?.start_date }} ~
                    {{ item.result.summary?.end_date }}
                  </span>
                </div>
                <div
                  v-if="item.result.warnings?.length"
                  class="warning-list compact"
                >
                  <div class="warning-title">
                    <i class="bi bi-exclamation-triangle" />提示（不阻塞导入）
                  </div>
                  <div
                    v-for="(warning, index) in item.result.warnings"
                    :key="index"
                    class="warning-item"
                  >
                    {{ warning.message }}
                  </div>
                </div>
              </template>
              <template v-else>
                <div class="file-error-head">
                  校验未通过，共 {{ item.result.errors?.length || 0 }} 条问题
                </div>
                <div class="error-list compact">
                  <div
                    v-for="(error, index) in item.result.errors"
                    :key="index"
                    class="error-item"
                  >
                    <span class="error-code">{{ error.code }}</span>
                    <span class="error-message">{{ error.message }}</span>
                    <span v-if="error.location" class="error-location">
                      {{ error.location }}
                    </span>
                  </div>
                </div>
                <div v-if="item.result.truncated" class="truncated-hint">
                  问题过多，仅展示前 50 条
                </div>
              </template>
            </div>
          </div>
        </div>

        <div class="action-row">
          <el-button
            type="primary"
            :disabled="!canValidate"
            :loading="validating"
            @click="handleValidate"
          >
            <i class="bi bi-shield-check" />开始校验
          </el-button>
          <el-button
            v-if="files.length"
            :disabled="validating || importing"
            @click="resetUpload"
          >
            <i class="bi bi-x-circle" />清除
          </el-button>
          <span v-if="validating" class="action-hint">
            正在校验 {{ validatedCount }}/{{ totalToValidate }} 个文件
          </span>
          <span v-else class="action-hint">校验阶段不会写入数据库</span>
        </div>

        <div v-if="importableCount" class="import-row">
          <el-button
            type="primary"
            size="large"
            :loading="importing"
            @click="handleImport"
          >
            <i class="bi bi-database-add" />导入全部通过文件（{{
              importableCount
            }} 个）
          </el-button>
          <span class="action-hint">导入后对应日期不可重复上传</span>
        </div>
      </div>
    </el-card>

    <el-card v-if="selectedCustomer" shadow="never" class="usage-card">
      <template #header>
        <div class="card-head">
          <span class="card-title">该客户已上传的用电数据</span>
          <span class="card-desc">明细列默认折叠，点击「明细」展开</span>
          <el-button
            class="delete-all-btn"
            type="danger"
            plain
            size="small"
            :loading="deletingAll"
            :disabled="!selectedCustomer.usage_day_count"
            @click="handleDeleteAllUsage"
          >
            <i class="bi bi-trash" />一键删除全部数据
          </el-button>
        </div>
      </template>
      <UsageTable
        :customer-id="selectedCustomer.id"
        :show-import-time="false"
        :refresh-key="refreshKey"
      />
    </el-card>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import UsageTable from "./components/UsageTable.vue";
import PageHeader from "@/components/PageHeader.vue";
import {
  listCustomers,
  getCustomer,
  validateUsage,
  importUsage,
  deleteAllUsage,
  USER_TYPE_LABELS,
  SIGNED_STATUS_LABELS,
  FORMAT_OPTIONS,
} from "./api";

const route = useRoute();

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const STATUS_LABELS = {
  pending: "待校验",
  validating: "校验中",
  valid: "校验通过",
  invalid: "校验未通过",
  error: "校验失败",
  importing: "导入中",
  imported: "已导入",
};

const fileInput = ref(null);
const files = ref([]);
const dragover = ref(false);
const format = ref("trading_center");

const customerOptions = ref([]);
const customerLoading = ref(false);
const selectedCustomerId = ref(null);
const selectedCustomer = ref(null);

const validating = ref(false);
const validatedCount = ref(0);
const totalToValidate = ref(0);
const importing = ref(false);
const deletingAll = ref(false);
const refreshKey = ref(0);

let fileSeq = 0;
const nextFileId = () => {
  fileSeq += 1;
  return fileSeq;
};

const VALUATABLE_STATUSES = ["pending", "invalid", "error"];

const canValidate = computed(
  () =>
    Boolean(selectedCustomer.value) &&
    files.value.some((item) => VALUATABLE_STATUSES.includes(item.status)) &&
    !validating.value &&
    !importing.value,
);

const importableCount = computed(
  () =>
    files.value.filter(
      (item) => item.status === "valid" && item.result?.token,
    ).length,
);

const formatFileSize = (size) => {
  if (!Number.isFinite(size)) return "—";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
  return `${(size / 1024 / 1024).toFixed(2)} MB`;
};

const formatTotal = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(2) : "0.00";
};

const searchCustomers = async (keyword) => {
  customerLoading.value = true;
  try {
    const res = await listCustomers({
      keyword: keyword || "",
      page: 1,
      page_size: 20,
    });
    customerOptions.value = res.data?.data?.items || [];
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "搜索客户失败");
  } finally {
    customerLoading.value = false;
  }
};

const handleSelectVisible = (visible) => {
  if (visible && !customerOptions.value.length) {
    searchCustomers("");
  }
};

const handleCustomerChange = async (id) => {
  files.value = [];
  if (!id) {
    selectedCustomer.value = null;
    return;
  }
  await loadSelectedCustomer(id);
};

const loadSelectedCustomer = async (id) => {
  try {
    const res = await getCustomer(id);
    selectedCustomer.value = res.data?.data || null;
    if (selectedCustomer.value) {
      selectedCustomerId.value = selectedCustomer.value.id;
      if (
        !customerOptions.value.some(
          (item) => item.id === selectedCustomer.value.id,
        )
      ) {
        customerOptions.value = [
          selectedCustomer.value,
          ...customerOptions.value,
        ];
      }
    }
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "加载客户信息失败");
    selectedCustomer.value = null;
  }
};

const handleFormatChange = (value) => {
  if (format.value === value) return;
  format.value = value;
  files.value.forEach((item) => {
    if (item.status === "imported") return;
    item.status = "pending";
    item.result = null;
    item.message = "";
  });
};

const pickFile = () => {
  fileInput.value?.click();
};

const fileKey = (picked) =>
  `${picked.name}__${picked.size}__${picked.lastModified}`;

const addFiles = (pickedList) => {
  const list = Array.from(pickedList || []);
  if (!list.length) return;

  const errors = [];
  const existingKeys = new Set(files.value.map((item) => item.key));
  const added = [];

  list.forEach((picked) => {
    if (!/\.(xlsx|xls)$/i.test(picked.name)) {
      errors.push(`${picked.name}：仅支持 .xlsx / .xls`);
      return;
    }
    if (picked.size > MAX_FILE_SIZE) {
      errors.push(`${picked.name}：超过 10MB`);
      return;
    }
    const key = fileKey(picked);
    if (existingKeys.has(key)) {
      errors.push(`${picked.name}：已在列表中`);
      return;
    }
    existingKeys.add(key);
    added.push({
      id: nextFileId(),
      key,
      file: picked,
      name: picked.name,
      size: picked.size,
      status: "pending",
      result: null,
      message: "",
    });
  });

  if (added.length) {
    files.value = [...files.value, ...added];
  }
  if (errors.length) {
    const shown = errors.slice(0, 3).join("；");
    const rest =
      errors.length > 3 ? `；另有 ${errors.length - 3} 个文件未加入` : "";
    ElMessage.warning(`${shown}${rest}`);
  }
};

const handleFileChange = (event) => {
  addFiles(event.target.files);
  event.target.value = "";
};

const handleDrop = (event) => {
  dragover.value = false;
  addFiles(event.dataTransfer?.files);
};

const removeFile = (id) => {
  const target = files.value.find((item) => item.id === id);
  if (!target) return;
  if (target.status === "validating" || target.status === "importing") return;
  files.value = files.value.filter((item) => item.id !== id);
};

const resetUpload = () => {
  files.value = [];
};

const handleValidate = async () => {
  if (!selectedCustomer.value) {
    ElMessage.warning("请先选择客户");
    return;
  }

  const targets = files.value.filter((item) =>
    VALUATABLE_STATUSES.includes(item.status),
  );
  if (!targets.length) {
    ElMessage.warning("没有待校验的文件");
    return;
  }

  validating.value = true;
  validatedCount.value = 0;
  totalToValidate.value = targets.length;

  try {
    for (const item of targets) {
      item.status = "validating";
      item.result = null;
      item.message = "";

      const formData = new FormData();
      formData.append("file", item.file);
      formData.append("format", format.value);

      try {
        const res = await validateUsage(
          selectedCustomer.value.id,
          formData,
        );
        const data = res.data?.data || {};
        item.result = data;
        item.status = data.valid ? "valid" : "invalid";
        if (!data.valid) {
          item.message = `发现 ${data.errors?.length || 0} 条问题`;
        }
      } catch (error) {
        const data = error.response?.data;
        item.status = "error";
        item.message = data?.error || "校验失败，请稍后重试";
      }

      validatedCount.value += 1;
    }

    const validCount = targets.filter(
      (item) => item.status === "valid",
    ).length;
    if (validCount === targets.length) {
      ElMessage.success(`${validCount} 个文件校验通过`);
    } else if (validCount > 0) {
      ElMessage.warning(
        `${validCount} 个文件通过，${targets.length - validCount} 个未通过`,
      );
    } else {
      ElMessage.warning("校验未通过，请查看问题列表");
    }
  } finally {
    validating.value = false;
    totalToValidate.value = 0;
  }
};

const handleImport = async () => {
  if (!selectedCustomer.value) return;

  const targets = files.value.filter(
    (item) => item.status === "valid" && item.result?.token,
  );
  if (!targets.length) return;

  importing.value = true;
  let successCount = 0;
  let importedDays = 0;
  let importedRows = 0;
  const failures = [];

  try {
    for (const item of targets) {
      item.status = "importing";
      try {
        const res = await importUsage(
          selectedCustomer.value.id,
          item.result.token,
        );
        const data = res.data?.data || {};
        item.status = "imported";
        item.message = `已导入 ${data.imported_days || 0} 天 / ${
          data.imported_rows || 0
        } 条`;
        successCount += 1;
        importedDays += data.imported_days || 0;
        importedRows += data.imported_rows || 0;
      } catch (error) {
        const data = error.response?.data;
        if (data?.code === "TOKEN_EXPIRED") {
          item.status = "pending";
          item.result = null;
          item.message = "校验结果已过期，请重新校验";
        } else if (data?.code === "DUPLICATE_DATES") {
          item.status = "invalid";
          item.message = data?.error || "存在重复日期，请重新校验";
          refreshKey.value += 1;
        } else {
          item.status = "valid";
          item.message = data?.error || "导入失败，请稍后重试";
        }
        failures.push(item.name);
      }
    }

    if (successCount > 0) {
      ElMessage.success(
        `导入成功：${successCount} 个文件 / ${importedDays} 天 / ${importedRows} 条小时记录`,
      );
      refreshKey.value += 1;
      await loadSelectedCustomer(selectedCustomer.value.id);
    }
    if (failures.length) {
      ElMessage.warning(`以下文件导入失败：${failures.join("、")}`);
    }
  } finally {
    importing.value = false;
  }
};

const handleDeleteAllUsage = async () => {
  const customer = selectedCustomer.value;
  if (!customer) return;

  try {
    await ElMessageBox.confirm(
      `确认删除「${customer.customer_name}」的全部用电数据？删除后需重新上传，且不可恢复。`,
      "删除全部用电数据",
      {
        type: "warning",
        confirmButtonText: "全部删除",
        cancelButtonText: "取消",
      },
    );
  } catch (error) {
    return;
  }

  deletingAll.value = true;
  try {
    const res = await deleteAllUsage(customer.id);
    const data = res.data?.data || {};
    ElMessage.success(
      `已删除 ${data.deleted_days || 0} 天数据（${
        data.deleted_rows || 0
      } 条小时记录）`,
    );
    refreshKey.value += 1;
    await loadSelectedCustomer(customer.id);
  } catch (error) {
    ElMessage.error(error.response?.data?.error || "删除失败，请稍后重试");
  } finally {
    deletingAll.value = false;
  }
};

watch(
  () => route.query.customerId,
  (value) => {
    if (value) {
      loadSelectedCustomer(Number(value));
    }
  },
);

onMounted(() => {
  searchCustomers("");
  const preset = route.query.customerId;
  if (preset) {
    loadSelectedCustomer(Number(preset));
  }
});
</script>

<style scoped>
.retail-page {
  padding: 20px 24px 48px;
  min-height: inherit;
  background:
    radial-gradient(900px 340px at 0% 0%, rgba(219, 234, 254, 0.6), rgba(219, 234, 254, 0) 70%),
    linear-gradient(180deg, #f7f9fc 0%, #edf1f7 100%);
}

.step-card {
  margin-bottom: 14px;
}

.step-head {
  display: flex;
  gap: 12px;
  margin-bottom: 14px;
}

.step-no {
  flex: none;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  background: #2c6fbb;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-top: 1px;
}

.step-title {
  font-size: 14px;
  font-weight: 600;
  color: #1f2937;
}

.step-desc {
  font-size: 12px;
  color: #6b7280;
  margin-top: 2px;
}

.option-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.option-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
}

.option-code {
  color: #94a3b8;
  font-size: 12px;
}

.customer-card {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border: 1px solid #dbe6f3;
  background: #f7fbff;
  border-radius: 8px;
}

.cc-main {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.cc-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #1f2937;
}

.cc-code {
  font-size: 12px;
  color: #6b7280;
}

.cc-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.cc-stats {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  color: #4b5563;
}

.cc-stats b {
  color: #1f2937;
}

.cc-stats .divider {
  width: 1px;
  height: 12px;
  background: #d6e2f0;
}

.format-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}

.format-card {
  display: flex;
  gap: 12px;
  padding: 14px;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}

.format-card:hover {
  border-color: #b9d2ef;
  background: #fbfdff;
}

.format-card.active {
  border-color: #2c6fbb;
  background: #f3f8fe;
}

.format-radio {
  flex: none;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: 1.5px solid #cbd5e1;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-top: 2px;
}

.format-card.active .format-radio {
  border-color: #2c6fbb;
}

.format-radio .dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: transparent;
}

.format-card.active .format-radio .dot {
  background: #2c6fbb;
}

.format-icon {
  flex: none;
  font-size: 20px;
  color: #2c6fbb;
  margin-top: 1px;
}

.format-label {
  font-size: 13.5px;
  font-weight: 600;
  color: #1f2937;
}

.format-desc {
  font-size: 12px;
  color: #6b7280;
  margin-top: 3px;
}

.format-cols {
  font-size: 11.5px;
  color: #94a3b8;
  margin-top: 6px;
}

.dropzone {
  border: 1.5px dashed #cbd5e1;
  border-radius: 9px;
  padding: 26px 16px;
  text-align: center;
  cursor: pointer;
  background: #fcfdff;
  transition: border-color 0.15s, background 0.15s;
}

.dropzone:hover,
.dropzone.dragover {
  border-color: #2c6fbb;
  background: #f5faff;
}

.file-input {
  display: none;
}

.dz-icon {
  font-size: 28px;
  color: #2c6fbb;
}

.dz-title {
  margin-top: 6px;
  font-size: 13.5px;
  color: #1f2937;
  font-weight: 500;
  word-break: break-all;
}

.dz-hint {
  margin-top: 3px;
  font-size: 12px;
  color: #94a3b8;
}

.file-list {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-item {
  padding: 8px 10px;
  border: 1px solid #e6edf6;
  border-radius: 9px;
  background: #fff;
}

.file-item.is-valid {
  border-color: #c6ecd2;
}

.file-item.is-invalid,
.file-item.is-error {
  border-color: #f3d6d6;
}

.file-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.file-icon {
  flex: none;
  font-size: 18px;
  color: #2c6fbb;
}

.file-main {
  flex: 1;
  min-width: 0;
}

.file-name {
  font-size: 12.5px;
  font-weight: 500;
  color: #1f2937;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-meta {
  margin-top: 2px;
  font-size: 11.5px;
  color: #8b95a5;
  word-break: break-all;
}

.file-status {
  flex: none;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  background: #f1f5f9;
  color: #475569;
}

.file-status.is-valid,
.file-status.is-imported {
  background: #f0fdf4;
  color: #15803d;
}

.file-status.is-invalid,
.file-status.is-error {
  background: #fef2f2;
  color: #b91c1c;
}

.file-status.is-validating,
.file-status.is-importing {
  background: #eff6ff;
  color: #1d4ed8;
}

.file-remove {
  flex: none;
  padding: 2px 4px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  cursor: pointer;
}

.file-remove:hover {
  color: #dc2626;
}

.file-remove:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.file-result {
  margin-top: 8px;
  padding-top: 8px;
  border-top: 1px dashed #eef1f5;
}

.file-summary {
  font-size: 12px;
  color: #4b5563;
}

.file-range {
  margin-left: 6px;
  color: #8b95a5;
}

.file-error-head {
  margin-bottom: 6px;
  font-size: 12px;
  font-weight: 600;
  color: #b91c1c;
}

.warning-list.compact {
  margin-top: 8px;
}

.error-list.compact {
  margin-top: 0;
  max-height: 180px;
}

@media (max-width: 640px) {
  .file-status {
    display: none;
  }
}

.action-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 14px;
}

.action-hint {
  font-size: 12px;
  color: #94a3b8;
}

.result-panel {
  margin-top: 16px;
}

.result-banner {
  display: flex;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 8px;
  align-items: flex-start;
}

.result-banner .bi {
  font-size: 18px;
}

.result-banner.success {
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
}

.result-banner.success .bi {
  color: #16a34a;
}

.result-banner.error {
  background: #fef2f2;
  border: 1px solid #fecaca;
}

.result-banner.error .bi {
  color: #dc2626;
}

.banner-title {
  font-size: 13.5px;
  font-weight: 600;
  color: #1f2937;
}

.banner-desc {
  font-size: 12px;
  color: #6b7280;
  margin-top: 2px;
}

.summary-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px 20px;
  margin-top: 12px;
  padding: 14px;
  border: 1px solid #eef1f5;
  border-radius: 8px;
}

.summary-item .k {
  font-size: 11.5px;
  color: #6b7280;
}

.summary-item .v {
  margin-top: 3px;
  font-size: 13px;
  color: #1f2937;
  font-weight: 500;
}

.warning-list {
  margin-top: 12px;
  padding: 10px 14px;
  background: #fffbeb;
  border: 1px solid #fde68a;
  border-radius: 8px;
  font-size: 12.5px;
  color: #92400e;
}

.warning-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: 600;
  margin-bottom: 4px;
}

.warning-item + .warning-item {
  margin-top: 3px;
}

.import-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
}

.error-list {
  margin-top: 12px;
  max-height: 300px;
  overflow-y: auto;
  border: 1px solid #f3d6d6;
  border-radius: 8px;
}

.error-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 12px;
  font-size: 12.5px;
  border-bottom: 1px solid #faf0f0;
}

.error-item:last-child {
  border-bottom: none;
}

.error-code {
  flex: none;
  font-size: 10.5px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  border-radius: 4px;
  padding: 0 5px;
  margin-top: 1px;
}

.error-message {
  flex: 1;
  color: #4b5563;
}

.error-location {
  flex: none;
  color: #94a3b8;
  font-size: 11.5px;
}

.truncated-hint {
  margin-top: 8px;
  font-size: 12px;
  color: #b45309;
}

.tag {
  display: inline-flex;
  align-items: center;
  font-size: 11.5px;
  padding: 1px 8px;
  border-radius: 999px;
  white-space: nowrap;
}

.tag-slate {
  color: #475569;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
}

.tag-green {
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
}

.tag-gray {
  color: #64748b;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
}

.card-head {
  display: flex;
  align-items: center;
  gap: 10px;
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

.delete-all-btn {
  margin-left: auto;
}

.mono {
  font-variant-numeric: tabular-nums;
}

.bi {
  margin-right: 2px;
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

@media (max-width: 860px) {
  .format-grid {
    grid-template-columns: 1fr;
  }

  .summary-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
