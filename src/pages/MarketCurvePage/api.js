import request from "@/utils/request";

export const getRatioStatus = (year, type) =>
    request.get("/api/market-data/ratio/status", { params: { year, type } });

export const getRatioCurve = (year, type) =>
    request.get("/api/market-data/ratio/curve", { params: { year, type } });

export const importRatioFile = (year, type, file) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("year", String(year));
    formData.append("type", type);
    return request.post("/api/market-data/ratio/import", formData);
};

export const deleteRatioYear = (year, type) =>
    request.delete("/api/market-data/ratio/year", { params: { year, type } });
