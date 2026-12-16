<template>
  <el-dialog
    :model-value="modelValue"
    :title="isEdit ? '编辑客户' : '新建客户'"
    width="560px"
    :close-on-click-modal="false"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      class="customer-form"
    >
      <div class="form-grid">
        <el-form-item label="电力用户编码" prop="customer_code" class="full">
          <el-input
            v-model="form.customer_code"
            placeholder="请输入电力用户编码，创建后不可修改"
            maxlength="64"
            :disabled="isEdit"
          />
        </el-form-item>
        <el-form-item
          label="电力用户名称"
          prop="customer_name"
          class="full"
        >
          <el-input
            v-model="form.customer_name"
            placeholder="请输入电力用户名称"
            maxlength="200"
          />
        </el-form-item>
        <el-form-item label="用户类型" prop="user_type">
          <el-select
            v-model="form.user_type"
            placeholder="请选择用户类型"
            style="width: 100%"
            @change="handleUserTypeChange"
          >
            <el-option
              v-for="item in USER_TYPE_OPTIONS"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="签约状态" prop="signed_status">
          <el-select
            v-model="form.signed_status"
            placeholder="请选择签约状态"
            style="width: 100%"
            :disabled="isSignedLocked"
          >
            <el-option
              v-for="item in signedStatusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
          <span v-if="isSignedLocked" class="form-hint">
            已签约由拉取已签约客户生成，不可手动修改
          </span>
        </el-form-item>
        <el-form-item label="是否峰谷" prop="is_peak_valley" class="full">
          <el-switch
            v-model="form.is_peak_valley"
            :active-value="1"
            :inactive-value="0"
            active-text="是"
            inactive-text="否"
            :disabled="isHospital"
            @change="handlePeakValleyChange"
          />
          <span class="form-hint">
            {{ isHospital ? "医院类型默认关闭峰谷，且不可修改" : "可手动调整" }}
          </span>
        </el-form-item>
        <el-form-item
          v-if="showPvRegion"
          label="地区 / 计量点"
          prop="pv_region"
          class="full"
        >
          <el-select
            v-model="form.pv_region"
            placeholder="请选择峰谷地区 / 计量点"
            style="width: 100%"
          >
            <el-option
              v-for="item in PV_REGION_OPTIONS"
              :key="item.value"
              :label="`${item.label}（${item.ratio}）`"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <div class="form-section full">储能与光伏</div>
        <el-form-item label="是否有储能" prop="has_storage" class="full">
          <el-switch
            v-model="form.has_storage"
            :active-value="1"
            :inactive-value="0"
            active-text="有"
            inactive-text="无"
            @change="handleStorageChange"
          />
        </el-form-item>
        <template v-if="form.has_storage === 1">
          <el-form-item label="储能容量 (MWh)" prop="storage_capacity_mwh">
            <el-input-number
              v-model="form.storage_capacity_mwh"
              :min="0"
              :precision="2"
              :controls="false"
              placeholder="选填"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="储能功率 (MW)" prop="storage_power_mw">
            <el-input-number
              v-model="form.storage_power_mw"
              :min="0"
              :precision="2"
              :controls="false"
              placeholder="选填"
              style="width: 100%"
            />
          </el-form-item>
        </template>
        <el-form-item label="是否有光伏" prop="has_pv" class="full">
          <el-switch
            v-model="form.has_pv"
            :active-value="1"
            :inactive-value="0"
            active-text="有"
            inactive-text="无"
            @change="handlePvChange"
          />
        </el-form-item>
        <template v-if="form.has_pv === 1">
          <el-form-item label="光伏装机容量 (MW)" prop="pv_capacity_mw">
            <el-input-number
              v-model="form.pv_capacity_mw"
              :min="0"
              :precision="2"
              :controls="false"
              placeholder="选填"
              style="width: 100%"
            />
          </el-form-item>
          <el-form-item label="光伏并网类型" prop="pv_grid_type">
            <el-select
              v-model="form.pv_grid_type"
              clearable
              placeholder="选填"
              style="width: 100%"
            >
              <el-option
                v-for="item in PV_GRID_TYPE_OPTIONS"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              />
            </el-select>
          </el-form-item>
        </template>
      </div>
    </el-form>
    <template #footer>
      <el-button @click="$emit('update:modelValue', false)">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        保存
      </el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { computed, reactive, ref, watch } from "vue";
import { ElMessage } from "element-plus";
import {
  USER_TYPE_OPTIONS,
  SIGNED_STATUS_OPTIONS,
  PV_REGION_OPTIONS,
  PV_GRID_TYPE_OPTIONS,
  createCustomer,
  updateCustomer,
} from "../api";

const props = defineProps({
  modelValue: { type: Boolean, default: false },
  customer: { type: Object, default: null },
});

const emit = defineEmits(["update:modelValue", "saved"]);

const formRef = ref(null);
const submitting = ref(false);

const isEdit = computed(() => Boolean(props.customer && props.customer.id));

const form = reactive({
  customer_code: "",
  customer_name: "",
  user_type: "",
  is_peak_valley: 0,
  pv_region: "",
  signed_status: "unsigned",
  has_storage: 0,
  has_pv: 0,
  storage_capacity_mwh: null,
  storage_power_mw: null,
  pv_capacity_mw: null,
  pv_grid_type: "",
});

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const isHospital = computed(() => form.user_type === "hospital");
const showPvRegion = computed(
  () => form.is_peak_valley === 1 && !isHospital.value,
);

// 已签约只能由「拉取已签约客户」产生：已签约客户的状态不可改，手动建档也不能选已签约
const isSignedLocked = computed(
  () => isEdit.value && props.customer?.signed_status === "signed",
);
const signedStatusOptions = computed(() =>
  isSignedLocked.value
    ? SIGNED_STATUS_OPTIONS
    : SIGNED_STATUS_OPTIONS.filter((item) => item.value !== "signed"),
);

const rules = {
  customer_code: [
    { required: true, message: "请输入电力用户编码", trigger: "blur" },
  ],
  customer_name: [
    { required: true, message: "请输入电力用户名称", trigger: "blur" },
  ],
  user_type: [{ required: true, message: "请选择用户类型", trigger: "change" }],
  signed_status: [
    { required: true, message: "请选择签约状态", trigger: "change" },
  ],
  pv_region: [
    {
      validator: (rule, value, callback) => {
        if (showPvRegion.value && !value) {
          callback(new Error("请选择峰谷地区 / 计量点"));
          return;
        }
        callback();
      },
      trigger: "change",
    },
  ],
};

const resetForm = () => {
  const customer = props.customer;
  form.customer_code = customer?.customer_code || "";
  form.customer_name = customer?.customer_name || "";
  form.user_type = customer?.user_type || "";
  // 医院类型强制关闭峰谷，即使历史数据存的是 1 也按否展示
  form.is_peak_valley =
    form.user_type === "hospital" ? 0 : Number(customer?.is_peak_valley) ? 1 : 0;
  form.pv_region =
    form.is_peak_valley === 1 ? customer?.pv_region || "" : "";
  form.signed_status = customer?.signed_status || "unsigned";
  form.has_storage = Number(customer?.has_storage) ? 1 : 0;
  form.has_pv = Number(customer?.has_pv) ? 1 : 0;
  form.storage_capacity_mwh = form.has_storage
    ? numberOrNull(customer?.storage_capacity_mwh)
    : null;
  form.storage_power_mw = form.has_storage
    ? numberOrNull(customer?.storage_power_mw)
    : null;
  form.pv_capacity_mw = form.has_pv ? numberOrNull(customer?.pv_capacity_mw) : null;
  form.pv_grid_type = form.has_pv ? customer?.pv_grid_type || "" : "";
  formRef.value?.clearValidate();
};

watch(
  () => props.modelValue,
  (visible) => {
    if (visible) resetForm();
  },
);

const handleUserTypeChange = (value) => {
  // 医院：峰谷固定为否；切回其他类型后恢复可编辑
  if (value === "hospital") {
    form.is_peak_valley = 0;
    form.pv_region = "";
  }
};

const handlePeakValleyChange = (value) => {
  if (!value) form.pv_region = "";
};

const handleStorageChange = (value) => {
  if (!value) {
    form.storage_capacity_mwh = null;
    form.storage_power_mw = null;
  }
};

const handlePvChange = (value) => {
  if (!value) {
    form.pv_capacity_mw = null;
    form.pv_grid_type = "";
  }
};

const handleSubmit = async () => {
  if (!formRef.value) return;
  const valid = await formRef.value.validate().catch(() => false);
  if (!valid) return;

  // 提交前再兜底一次，避免绕过禁用状态
  const isPeakValley = form.user_type === "hospital" ? 0 : form.is_peak_valley;

  submitting.value = true;
  try {
    if (isEdit.value) {
      await updateCustomer(props.customer.id, {
        customer_name: form.customer_name.trim(),
        user_type: form.user_type,
        is_peak_valley: isPeakValley,
        pv_region: isPeakValley === 1 ? form.pv_region : null,
        signed_status: form.signed_status,
        has_storage: form.has_storage,
        has_pv: form.has_pv,
        storage_capacity_mwh: form.storage_capacity_mwh ?? null,
        storage_power_mw: form.storage_power_mw ?? null,
        pv_capacity_mw: form.pv_capacity_mw ?? null,
        pv_grid_type: form.pv_grid_type || null,
      });
      ElMessage.success("客户档案已更新");
    } else {
      await createCustomer({
        customer_code: form.customer_code.trim(),
        customer_name: form.customer_name.trim(),
        user_type: form.user_type,
        is_peak_valley: isPeakValley,
        pv_region: isPeakValley === 1 ? form.pv_region : null,
        signed_status: form.signed_status,
        has_storage: form.has_storage,
        has_pv: form.has_pv,
        storage_capacity_mwh: form.storage_capacity_mwh ?? null,
        storage_power_mw: form.storage_power_mw ?? null,
        pv_capacity_mw: form.pv_capacity_mw ?? null,
        pv_grid_type: form.pv_grid_type || null,
      });
      ElMessage.success("客户创建成功");
    }
    emit("update:modelValue", false);
    emit("saved");
  } catch (error) {
    const data = error.response?.data;
    const message =
      data?.code === "CODE_EXISTS"
        ? "电力用户编码已存在，请更换"
        : data?.error || data?.message || "保存失败";
    ElMessage.error(message);
  } finally {
    submitting.value = false;
  }
};
</script>

<style scoped>
.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 16px;
}

.form-grid .full {
  grid-column: 1 / -1;
}

.form-section {
  margin: 4px 0 12px;
  padding-top: 10px;
  border-top: 1px dashed #e2e8f0;
  font-size: 13px;
  font-weight: 600;
  color: #334155;
}

.form-hint {
  margin-left: 12px;
  font-size: 12px;
  color: #94a3b8;
}
</style>
