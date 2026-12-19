"use client";

import { useCallback } from "react";
import useApiService from "@/config/useApi";
import { LoginRequest, LoginResponse } from "@/types/Auth";

export function useAuthManager() {
  const { callApi, loading } = useApiService();

  const login = useCallback(
    async (credentials: LoginRequest): Promise<LoginResponse> => {
      const response = await callApi("post", "auth/login", credentials);
      // The backend response advice wraps successful responses in ApiResponse.
      return response.data;
    },
    [callApi]
  );

  return { login, loading };
}
