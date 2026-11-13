"use client";
import api from "@/config/axiosInstance";
import { addToast } from "@heroui/react";
import { useCallback, useState } from "react";

const useApiService = () => {
  const [loading, setIsLoading] = useState<boolean>(false);

  const callApi = useCallback(
    async (
      method: "get" | "post" | "patch" | "put" | "delete",
      url: string,
      data?: any
    ) => {
      try {
        setIsLoading(true);
        const cleanUrl = url.startsWith("/") ? url.slice(1) : url;
        const response = await api[method](cleanUrl, data);
        return response.data;
      } catch (e: any) {
        // 4xx là lỗi nghiệp vụ (trùng, không hợp lệ...) đã được báo bằng toast ở nơi gọi;
        // chỉ console.error cho lỗi server/mạng để không bật overlay lỗi của Next.js.
        const status = e?.response?.status;
        if (status && status < 500) {
          console.warn(`[API ${status}] ${method.toUpperCase()} ${url}:`, e?.response?.data?.message ?? e.message);
        } else {
          console.error(e);
        }
        throw e;
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  return { loading, callApi, setIsLoading };
};

export default useApiService;
