"use client";

import { useCallback } from "react";
import useApiService from "@/config/useApi";
import { CustomerDTO, VehicleDTO } from "@/types/OrderResponse";

interface CustomerVehicleSearchItem {
  id: string;
  name: string;
  phone: string | null;
  zaloName?: string | null;
  zaloContact?: string | null;
  vehicles?: Array<{
    id: string;
    customerId?: string;
    brandCode: string;
    brandName: string;
    modelCode: string;
    modelName: string;
    licensePlate: string;
    size: string;
    imageUrl?: string;
  }>;
}

function mapSearchCustomer(item: CustomerVehicleSearchItem): CustomerDTO {
  const vehicles: VehicleDTO[] = (item.vehicles ?? []).map((vehicle) => ({
    id: vehicle.id,
    licensePlate: vehicle.licensePlate,
    brandId: 0,
    brandCode: vehicle.brandCode,
    brandName: vehicle.brandName,
    modelId: 0,
    modelCode: vehicle.modelCode,
    modelName: vehicle.modelName,
    size: vehicle.size,
    imageUrl: vehicle.imageUrl ?? "",
    customerId: vehicle.customerId ?? item.id,
  }));

  return {
    id: item.id,
    name: item.name,
    phone: item.phone ?? "",
    zaloName: item.zaloName,
    zaloContact: item.zaloContact,
    vehicles,
  };
}

export function useCustomerManager() {
  const { callApi, loading, setIsLoading } = useApiService();

  const getCustomersByPhoneOrPlate = useCallback(
    async (phone: string): Promise<CustomerDTO[]> => {
      if (!phone.trim()) return [];

      setIsLoading(true);
      try {
        const response = await callApi(
          "get",
          `customer/by-phone-or-plate?phone=${encodeURIComponent(phone)}`
        );

        const customers = response?.data as CustomerVehicleSearchItem[] | undefined;
        return Array.isArray(customers) ? customers.map(mapSearchCustomer) : [];
      } catch (error: any) {
        console.error("Lỗi khi tìm khách hàng theo SĐT:", error);
        
        // Có message từ server (400 dữ liệu sai, 409 trùng SĐT...) → báo cho người dùng
        if (error.response?.data?.message) {
          const serverMessage = error.response.data.message;
          const customError = new Error(serverMessage);
          customError.name = 'BadRequest';
          throw customError;
        }
        
        return [];
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const createCustomer = useCallback(
    async (payload: any) => {
      setIsLoading(true);
      try {
        const response = await callApi("post", "customer/insert", payload);
        return response?.data ?? null;
      } catch (error: any) {
        console.error("Lỗi khi tạo khách hàng:", error);
        
        // Kiểm tra nếu là lỗi 400 và có message từ server
        if (error.response?.status === 400 && error.response?.data?.message) {
          const serverMessage = error.response.data.message;
          const customError = new Error(serverMessage);
          customError.name = 'BadRequest';
          throw customError;
        }
        
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const updateCustomer = useCallback(
    async (id: string, payload: { customerName: string; phone: string; zaloName?: string; note?: string }) => {
      setIsLoading(true);
      try {
        const response = await callApi("patch", `customer/update/${id}`, payload);
        return response?.data;
      } catch (error: any) {
        console.error("Lỗi khi cập nhật khách hàng:", error);
        
        // Kiểm tra nếu là lỗi 400 và có message từ server
        if (error.response?.status === 400 && error.response?.data?.message) {
          // Ném lỗi với message từ server để component có thể bắt và hiển thị
          const serverMessage = error.response.data.message;
          const customError = new Error(serverMessage);
          customError.name = 'BadRequest';
          throw customError;
        }
        
        throw error;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );
  return {
    getCustomersByPhoneOrPlate,
    createCustomer,
    updateCustomer,
    loading,
  };
}
