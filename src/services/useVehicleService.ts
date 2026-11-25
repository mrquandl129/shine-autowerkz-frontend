"use client";

import { useCallback } from "react";
import useApiService from "@/config/useApi";
import type {
  AutoLinkPreview,
  AutoLinkResult,
  DuplicateVehicleGroup,
  MergeLog,
  MergePreviewResult,
  MergeVehicleRequest,
  MergeVehicleResult,
  PlateCheckResult,
  VehicleInfoUpdate,
  VehicleLinkFilter,
  VehicleManagementPage,
  VehicleVisitStats,
} from "@/types/Vehicle";

export function useVehicleService() {
  const { callApi, loading, setIsLoading } = useApiService();

  const checkPlate = useCallback(
    async (plate: string): Promise<PlateCheckResult | null> => {
      if (!plate.trim()) return null;
      try {
        const response = await callApi(
          "get",
          `vehicles/check-plate?plate=${encodeURIComponent(plate)}`
        );
        return response?.data ?? null;
      } catch (error) {
        console.error("Lỗi khi kiểm tra biển số:", error);
        return null;
      }
    },
    [callApi]
  );

  const linkCustomerToVehicle = useCallback(
    async (vehicleId: string, customerId: string) => {
      setIsLoading(true);
      try {
        const response = await callApi(
          "post",
          `vehicles/${vehicleId}/link-customer/${customerId}`
        );
        return response?.data ?? null;
      } catch (error) {
        console.warn("Lỗi khi liên kết xe với khách hàng:", (error as any)?.response?.data?.message ?? error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const transferVehicleOwnership = useCallback(
    async (vehicleId: string, newCustomerId: string) => {
      setIsLoading(true);
      try {
        const response = await callApi(
          "post",
          `vehicles/${vehicleId}/transfer-ownership/${newCustomerId}`
        );
        return response?.data ?? null;
      } catch (error) {
        console.warn("Lỗi khi chuyển quyền sở hữu xe:", (error as any)?.response?.data?.message ?? error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const getDuplicateVehicleGroups = useCallback(async (): Promise<
    DuplicateVehicleGroup[]
  > => {
    setIsLoading(true);
    try {
      const response = await callApi("get", "admin/duplicate-vehicles");
      return response?.data ?? [];
    } catch (error) {
      console.error("Lỗi khi tải danh sách xe trùng lặp:", error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [callApi, setIsLoading]);

  const mergeDuplicateVehicles = useCallback(
    async (payload: MergeVehicleRequest): Promise<MergeVehicleResult | null> => {
      setIsLoading(true);
      try {
        const response = await callApi(
          "post",
          "admin/duplicate-vehicles/merge",
          payload
        );
        return response?.data ?? null;
      } catch (error) {
        console.error("Lỗi khi gộp xe trùng lặp:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const getMergePreview = useCallback(
    async (
      vehicleIds: string[],
      primaryCustomerId?: string | null
    ): Promise<MergePreviewResult> => {
      setIsLoading(true);
      try {
        const params = new URLSearchParams();
        params.set("vehicleIds", vehicleIds.join(","));
        if (primaryCustomerId) {
          params.set("primaryCustomerId", primaryCustomerId);
        }
        const response = await callApi(
          "get",
          `admin/duplicate-vehicles/preview?${params.toString()}`
        );
        return response?.data ?? { vehicles: [], totalOrders: 0, totalSpending: 0 };
      } catch (error) {
        console.error("Lỗi khi tải bản xem trước gộp xe:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const getMergeLogs = useCallback(async (): Promise<MergeLog[]> => {
    setIsLoading(true);
    try {
      const response = await callApi("get", "admin/duplicate-vehicles/logs");
      return response?.data ?? [];
    } catch (error) {
      console.error("Lỗi khi tải lịch sử gộp xe:", error);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [callApi, setIsLoading]);

  const getAutoLinkPreview = useCallback(async (): Promise<AutoLinkPreview> => {
    setIsLoading(true);
    try {
      const response = await callApi("get", "admin/auto-link/preview");
      return response?.data ?? { totalUnlinked: 0, safeToLink: 0, conflicts: 0, previewItems: [], conflictItems: [] };
    } catch (error) {
      console.error("Lỗi khi tải preview auto-link:", error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [callApi, setIsLoading]);

  const executeAutoLink = useCallback(async (): Promise<AutoLinkResult> => {
    setIsLoading(true);
    try {
      const response = await callApi("post", "admin/auto-link/execute");
      return response?.data ?? { linked: 0, skipped: 0, conflicts: 0 };
    } catch (error) {
      console.error("Lỗi khi thực hiện auto-link:", error);
      throw error;
    } finally {
      setIsLoading(false);
    }
  }, [callApi, setIsLoading]);

  // ── Trang Quản lý xe ───────────────────────────────────────────────────────
  const getManagedVehicles = useCallback(
    async (query: { search?: string; linked?: VehicleLinkFilter; page: number; size: number }) => {
      const params = new URLSearchParams({ page: String(query.page), size: String(query.size) });
      if (query.search?.trim()) params.set("search", query.search.trim());
      if (query.linked && query.linked !== "all") params.set("linked", query.linked);
      const response = await callApi("get", `vehicles/management?${params.toString()}`);
      return (response?.data ?? null) as VehicleManagementPage | null;
    },
    [callApi]
  );

  /** Top hãng / dòng xe vào xưởng nhiều nhất. dateFrom/dateTo: yyyy-MM-dd, bỏ trống = toàn bộ. */
  const getVehicleVisitStats = useCallback(
    async (query: { dateFrom?: string; dateTo?: string; limit?: number }) => {
      const params = new URLSearchParams({ limit: String(query.limit ?? 10) });
      if (query.dateFrom) params.set("dateFrom", query.dateFrom);
      if (query.dateTo) params.set("dateTo", query.dateTo);
      const response = await callApi("get", `vehicles/management/stats?${params.toString()}`);
      return (response?.data ?? null) as VehicleVisitStats | null;
    },
    [callApi]
  );

  /** Sửa hãng / dòng xe / ảnh / ghi chú. Biển số không đổi được. */
  const updateVehicleInfo = useCallback(
    async (vehicleId: string, data: VehicleInfoUpdate) => {
      const response = await callApi("patch", `vehicles/${vehicleId}/info`, data);
      return response?.data ?? null;
    },
    [callApi]
  );

  /** Gắn xe cho khách; includeOrders = gán luôn các hoá đơn "Khách lẻ" của xe cho khách. */
  const assignVehicleToCustomer = useCallback(
    async (vehicleId: string, customerId: string, includeOrders: boolean) => {
      const response = await callApi(
        "post",
        `vehicles/${vehicleId}/assign-customer/${customerId}?includeOrders=${includeOrders}`
      );
      return (response?.data?.ordersAssigned ?? 0) as number;
    },
    [callApi]
  );

  return {
    loading,
    checkPlate,
    getManagedVehicles,
    getVehicleVisitStats,
    updateVehicleInfo,
    assignVehicleToCustomer,
    linkCustomerToVehicle,
    transferVehicleOwnership,
    getDuplicateVehicleGroups,
    mergeDuplicateVehicles,
    getMergePreview,
    getMergeLogs,
    getAutoLinkPreview,
    executeAutoLink,
  };
}
