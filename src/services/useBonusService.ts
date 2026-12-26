"use client";

import { useCallback } from "react";
import useApiService from "@/config/useApi";
import type { BonusPeriodData, BonusPeriodRecord, BonusServices } from "@/types/Bonus";

export function useBonusService() {
  const { callApi } = useApiService();

  /** Các xe có tổng dịch vụ từ minPrice trong khoảng ngày yyyy-MM-dd, tính cả hai đầu. */
  const getLargeServices = useCallback(
    async (dateFrom: string, dateTo: string, minPrice: number): Promise<BonusServices> => {
      const params = new URLSearchParams({ dateFrom, dateTo, minPrice: String(minPrice) });
      const response = await callApi("get", `bonus/large-services?${params.toString()}`);
      return response.data;
    },
    [callApi]
  );

  const getPeriod = useCallback(
    async (month: string): Promise<BonusPeriodRecord> => (await callApi("get", `bonus/periods/${month}`)).data,
    [callApi]
  );

  /** `version` là phiên bản đang sửa; server trả 409 nếu kỳ đã được lưu ở nơi khác. */
  const savePeriod = useCallback(
    async (month: string, data: BonusPeriodData, version: number | null): Promise<BonusPeriodRecord> =>
      (await callApi("put", `bonus/periods/${month}`, { data, version })).data,
    [callApi]
  );

  return { getLargeServices, getPeriod, savePeriod };
}
