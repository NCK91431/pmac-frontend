import { defineStore } from "pinia";
import {
    getTimeSegment,
    saveTimeSegment,
    getBondConfig,
    saveBondConfig,
    getSigningParams,
    saveSigningParams,
} from "@/pages/MarketConfigPage/api";

export const SEGMENT_META = [
    { key: "sharp", label: "尖", color: "#dc2626", bg: "#fef2f2" },
    { key: "peak", label: "峰", color: "#ea580c", bg: "#fff7ed" },
    { key: "flat", label: "平", color: "#2563eb", bg: "#eff6ff" },
    { key: "valley", label: "谷", color: "#0f766e", bg: "#f0fdfa" },
];

export const DEFAULT_TIME_SEGMENT = {
    sharp: [],
    peak: [10, 11, 14, 15, 16, 17, 18, 19],
    flat: [8, 9, 12, 13, 20, 21, 22, 23],
    valley: [0, 1, 2, 3, 4, 5, 6, 7],
};

export const DEFAULT_BOND = {
    retail: { qty: 120000, grade: "AA", k: 3 },
    vpp: { cap: 300, hours: 1500, grade: "AA" },
};

const clone = (value) => ({
    sharp: [...(value?.sharp || [])],
    peak: [...(value?.peak || [])],
    flat: [...(value?.flat || [])],
    valley: [...(value?.valley || [])],
});

export const useSigningConfigStore = defineStore("signingConfig", {
    state: () => ({
        timeSegment: clone(DEFAULT_TIME_SEGMENT),
        bond: JSON.parse(JSON.stringify(DEFAULT_BOND)),
        bondUpdatedAt: null,
        bondLoaded: false,
        bondLoading: false,
        bondSaving: false,
        signingParams: null,
        signingParamsUpdatedAt: null,
        signingParamsLoaded: false,
        signingParamsLoading: false,
        signingParamsSaving: false,
        updatedAt: null,
        loaded: false,
        loading: false,
        saving: false,
        companyId: null,
    }),
    actions: {
        syncCompany() {
            let id = null;
            try {
                const user = JSON.parse(localStorage.getItem("userInfo") || "null");
                const parsed = Number(user?.company_id);
                id = Number.isInteger(parsed) && parsed > 0 ? parsed : null;
            } catch {
                id = null;
            }
            if (this.companyId === id) return;
            this.$reset();
            this.companyId = id;
        },
        async load(force = false) {
            this.syncCompany();
            if (this.loaded && !force) return;
            this.loading = true;
            try {
                const res = await getTimeSegment();
                const data = res.data?.data || {};
                this.timeSegment = clone(data.value || DEFAULT_TIME_SEGMENT);
                this.updatedAt = data.updated_at || null;
                this.loaded = true;
            } finally {
                this.loading = false;
            }
        },
        async save(value) {
            this.saving = true;
            try {
                const res = await saveTimeSegment(value);
                const data = res.data?.data || {};
                this.timeSegment = clone(data.value || value);
                this.updatedAt = data.updated_at || null;
                this.loaded = true;
                return this.timeSegment;
            } finally {
                this.saving = false;
            }
        },
        async loadBond(force = false) {
            this.syncCompany();
            if (this.bondLoaded && !force) return;
            this.bondLoading = true;
            try {
                const res = await getBondConfig();
                const data = res.data?.data || {};
                this.bond = {
                    retail: { ...DEFAULT_BOND.retail, ...(data.value?.retail || {}) },
                    vpp: { ...DEFAULT_BOND.vpp, ...(data.value?.vpp || {}) },
                };
                this.bondUpdatedAt = data.updated_at || null;
                this.bondLoaded = true;
            } finally {
                this.bondLoading = false;
            }
        },
        async saveBond(value) {
            this.bondSaving = true;
            try {
                const res = await saveBondConfig(value);
                const data = res.data?.data || {};
                this.bond = {
                    retail: { ...DEFAULT_BOND.retail, ...(data.value?.retail || {}) },
                    vpp: { ...DEFAULT_BOND.vpp, ...(data.value?.vpp || {}) },
                };
                this.bondUpdatedAt = data.updated_at || null;
                this.bondLoaded = true;
                return this.bond;
            } finally {
                this.bondSaving = false;
            }
        },
        async loadSigningParams(force = false) {
            this.syncCompany();
            if (this.signingParamsLoaded && !force) return;
            this.signingParamsLoading = true;
            try {
                const res = await getSigningParams();
                const data = res.data?.data || {};
                this.signingParams = data.value || null;
                this.signingParamsUpdatedAt = data.updated_at || null;
                this.signingParamsLoaded = true;
            } finally {
                this.signingParamsLoading = false;
            }
        },
        async saveSigningParams(value) {
            this.signingParamsSaving = true;
            try {
                const res = await saveSigningParams(value);
                const data = res.data?.data || {};
                this.signingParams = data.value || value;
                this.signingParamsUpdatedAt = data.updated_at || null;
                this.signingParamsLoaded = true;
                return this.signingParams;
            } finally {
                this.signingParamsSaving = false;
            }
        },
    },
});
