"use client";

import { useCallback, useEffect, useState } from "react";
import type { ServiceDTO } from "@/types/OrderResponse";
import type { ServiceItem } from "@/types/Service";
import { useServiceCatalog } from "@/services/useServiceCatalog";
import { adaptServiceItem } from "@/shared/utils/order/serviceItemAdapter";

/**
 * Danh sách dịch vụ cho form tạo/sửa hóa đơn — chỉ dùng dịch vụ hệ thống mới
 * (GET /services), giống bản ShineAutowerkz_Project.
 * adaptServiceItem gán ID âm ổn định → catalog loading effect dùng synthetic catalogs.
 */
export function useServiceForm() {
  const [services, setServices] = useState<ServiceDTO[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const { getServices } = useServiceCatalog();

  const fetchServices = useCallback(async () => {
    setLoadingServices(true);
    try {
      const items: ServiceItem[] = await getServices();
      setServices(
        items
          .filter((item) => item.active)
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
          .map(adaptServiceItem)
      );
    } catch (e) {
      console.error("[useServiceForm] Error loading services:", e);
    } finally {
      setLoadingServices(false);
    }
  }, [getServices]);

  useEffect(() => {
    fetchServices();
  }, [fetchServices]);

  return { services, loadingServices, serviceTypeNames: {}, refetchServices: fetchServices };
}
