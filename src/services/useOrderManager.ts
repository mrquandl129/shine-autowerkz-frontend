"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import useApiService from "@/config/useApi";
import { mapFullOrderToRequest } from "@/utils/mapperCreateOrder";
import { mapFullOrderToUpdateRequest } from "@/utils/mapperUpdateOrder";
import { OrderResponseDTO } from "@/types/OrderResponse";

export interface OrderPageQuery {
  page: number; // 0-based
  size: number;
  search?: string;
  dateFrom?: string; // YYYY-MM-DD
  dateTo?: string; // YYYY-MM-DD
  sort?: "payment" | "time" | null;
}

export interface OrderPage {
  content: OrderResponseDTO[];
  totalElements: number;
  totalPages: number;
}

export function useOrderManager() {
  const { callApi, loading, setIsLoading } = useApiService();
  const router = useRouter();

  // Fetch a single page; search, date range and sorting are applied server-side
  // so the table never has to download every order.
  const getOrdersPage = useCallback(
    async (query: OrderPageQuery): Promise<OrderPage> => {
      const params = new URLSearchParams({
        page: String(Math.max(query.page, 0)),
        size: String(query.size),
      });
      if (query.search?.trim()) params.set("search", query.search.trim());
      if (query.dateFrom) params.set("dateFrom", query.dateFrom);
      if (query.dateTo) params.set("dateTo", query.dateTo);
      if (query.sort) params.set("sort", query.sort);

      const response = await callApi("get", `orders/?${params.toString()}`);
      const page = response?.data;
      return {
        content: page?.content ?? [],
        totalElements: page?.totalElements ?? 0,
        totalPages: page?.totalPages ?? 0,
      };
    },
    [callApi]
  );

  const getOrderById = useCallback(
    async (id: string) => {
      if (!id) return null;
      setIsLoading(true);
      try {
        const response = await callApi("get", `orders/${id}`);
        return response?.data;
      } catch (error: any) {
        // 404 = hoá đơn không tồn tại / đã huỷ: nơi gọi tự xử lý, không bật overlay lỗi
        if (error?.response?.status !== 404) console.error("Lỗi khi gọi API getOrderById:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const getOrderByCode = useCallback(
    async (code: string) => {
      if (!code) return null;
      setIsLoading(true);
      try {
        const response = await callApi("get", `orders/code/${code}`);
        return response?.data;
      } catch (error: any) {
        console.error("Lỗi khi gọi API getOrderById:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const createOrder = useCallback(
    async (orderData: OrderResponseDTO) => {
      setIsLoading(true);
      try {
        //Map
        const orderRequest = mapFullOrderToRequest(orderData);
        console.log("Order request data:", orderRequest);
        const response = await callApi(
          "post",
          "orders/create-order",
          orderRequest
        );
        return response?.data;
      } catch (error) {
        console.error("Lỗi tạo đơn hàng:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const updateOrder = useCallback(
    async (order: OrderResponseDTO, id: string) => {
      setIsLoading(true);
      try {
        const requestBody = mapFullOrderToUpdateRequest(id, order);
        const response = await callApi("patch", "orders/update", requestBody);
        return response;
      } catch (error) {
        console.error("Lỗi cập nhật đơn hàng:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const bulkUpdatePaymentStatus = useCallback(
    async (orderIds: string[], paymentStatus: string): Promise<number> => {
      setIsLoading(true);
      try {
        const response = await callApi("patch", "orders/bulk-payment", {
          orderIds,
          paymentStatus,
        });
        return response ?? 0;
      } catch (error) {
        console.error("Lỗi cập nhật thanh toán hàng loạt:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const cancelOrderById = useCallback(
    async (id: string) => {
      if (!id) return;
      setIsLoading(true);
      try {
        const response = await callApi("patch", `orders/cancel/${id}`);
        return response;
      } catch (error) {
        console.error("Lỗi huỷ đơn hàng:", error);
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  return {
    getOrdersPage,
    getOrderById,
    getOrderByCode,
    createOrder,
    updateOrder,
    bulkUpdatePaymentStatus,
    cancelOrderById,
    loading,
  };
}
