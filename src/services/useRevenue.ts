"use client";

import { useCallback, useState, useEffect } from "react";
import useApiService from "@/config/useApi";
export type RevenueData = {
    orderDate?: string
    serviceTypeCode?: string
    serviceName?: string
    serviceTypeName?: string
    netRevenue?: string
    grossRevenue?: string
}

export type RevenueRequest = {
    startDate: string
    endDate: string
    orderStatus?: string
}

export function useRevenue() {
    const { callApi, loading, setIsLoading } = useApiService();

    const getRevenue = useCallback(async (request: RevenueRequest) => {
        setIsLoading(true);
        try {
          const response = await callApi("post", "revenue", request);
          return response;
        } catch (error: any) {
          throw error;
        } finally {
          setIsLoading(false);
        }
      }, [callApi, setIsLoading]);
  

  return { getRevenue, loading }
}
