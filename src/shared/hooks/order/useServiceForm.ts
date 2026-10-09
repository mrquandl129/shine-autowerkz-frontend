"use client";

import { useCallback, useEffect, useState } from "react";
import type { ServiceDTO } from "@/types/OrderResponse";
import { useServiceManager as useServiceManagerService } from "@/services/useServiceAll";
import { useServiceCatalog } from "@/services/useServiceCatalog";
import { useServiceCategory } from "@/services/useServiceCategory";
import { adaptServiceItem } from "@/shared/utils/order/serviceItemAdapter";

// 🔥 Hàm tự động lấy số từ STxxxx
function extractTypeOrder(code?: string | null) {
  const match = code?.match(/ST(\d+)/);
  return match ? Number(match[1]) : 9999; // nếu không match → đẩy xuống cuối
}

export function useServiceForm() {
  const [services, setServices] = useState<ServiceDTO[]>([]);
  const [loadingServices, setLoadingServices] = useState(false);
  const [serviceTypeNames, setServiceTypeNames] = useState<Record<string, string>>({});
  const { getAllServiceCode, getAllServiceType } = useServiceManagerService();
  const { getServices } = useServiceCatalog();
  const { getAll } = useServiceCategory();
  const [refreshVersion, setRefreshVersion] = useState(0);
  const refetchServices = useCallback(() => setRefreshVersion(value => value + 1), []);

  useEffect(() => {
    let mounted = true;

    (async () => {
      setLoadingServices(true);
      try {
        const [data, types, items, categories] = await Promise.all([
          getAllServiceCode(),
          getAllServiceType(),
          getServices({ active: true }),
          getAll(true),
        ]);

        if (mounted) {
          const sorted = [...data].sort(
            (a, b) =>
              extractTypeOrder(a.serviceTypeCode) -
              extractTypeOrder(b.serviceTypeCode)
          );
          setServices([...sorted, ...items.filter(item => item.active).map(adaptServiceItem)]);

          if (Array.isArray(types)) {
            const map: Record<string, string> = {};
            for (const t of types) {
              map[t.code] = t.serviceTypeName || t.code;
            }
            for (const category of categories) map[category.code] = category.name;
            setServiceTypeNames(map);
          }
        }
      } catch (e) {
        console.error("[useServiceForm] Error loading services:", e);
      } finally {
        if (mounted) setLoadingServices(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [getAllServiceCode, getAllServiceType, getServices, getAll, refreshVersion]);

  return { services, loadingServices, serviceTypeNames, refetchServices };
}
