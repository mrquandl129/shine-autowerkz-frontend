"use client";

import { useCallback } from "react";
import useApiService from "@/config/useApi";
import type { ServiceItem } from "@/types/Service";

type ServiceApiItem = Omit<ServiceItem, "type"> & { typeDetail?: string | null };

function fromApi(item: ServiceApiItem): ServiceItem {
  return { ...item, type: item.typeDetail ?? undefined };
}

function toApiPayload(data: Partial<ServiceItem>) {
  const { type, ...rest } = data;
  return { ...rest, typeDetail: type };
}

export function useServiceCatalog() {
  const { callApi, loading } = useApiService();

  const getServices = useCallback(
    async (params?: { category?: string; active?: boolean }) => {
      let url = "services";
      const qs: string[] = [];
      if (params?.category) qs.push(`category=${encodeURIComponent(params.category)}`);
      if (params?.active !== undefined) qs.push(`active=${params.active}`);
      if (qs.length) url += `?${qs.join("&")}`;
      const response = await callApi("get", url);
      return Array.isArray(response?.data) ? response.data.map(fromApi) : [];
    },
    [callApi]
  );

  const getCategories = useCallback(async () => {
    const response = await callApi("get", "services/categories");
    return Array.isArray(response?.data) ? response.data : [];
  }, [callApi]);

  const getBonusServices = useCallback(async () => {
    const response = await callApi("get", "services/bonus");
    return Array.isArray(response?.data) ? response.data.map(fromApi) : [];
  }, [callApi]);

  const createService = useCallback(
    async (data: Omit<ServiceItem, "id">) => {
      const response = await callApi("post", "services", toApiPayload(data));
      return fromApi(response?.data as ServiceApiItem);
    },
    [callApi]
  );

  const updateService = useCallback(
    async (id: string, data: Partial<ServiceItem>) => {
      const response = await callApi("put", `services/${id}`, toApiPayload(data));
      return fromApi(response?.data as ServiceApiItem);
    },
    [callApi]
  );

  const deleteService = useCallback(
    async (id: string) => {
      await callApi("delete", `services/${id}`);
    },
    [callApi]
  );

  const toggleActive = useCallback(
    async (id: string, active: boolean) => {
      const response = await callApi("put", `services/${id}`, { active });
      return fromApi(response?.data as ServiceApiItem);
    },
    [callApi]
  );

  return {
    loading,
    getServices,
    getCategories,
    getBonusServices,
    createService,
    updateService,
    deleteService,
    toggleActive,
  };
}
