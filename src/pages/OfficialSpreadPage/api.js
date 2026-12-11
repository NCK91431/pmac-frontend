import request from "@/utils/request";

export const getOfficialOverviewApi = () =>
  request.get("/api/official-price-data/overview");

export const getOfficialPeriodsApi = (date) =>
  request.get("/api/official-price-data/periods", { params: { date } });

export const backfillOfficialApi = (date) =>
  request.post("/api/official-price-data/backfill", { date });
