"use client";

import { useCallback } from "react";
import useApiService from "@/config/useApi";
import type {
  Appointment,
  CancelAppointmentRequest,
  ConfirmAppointmentRequest,
  ConvertAppointmentRequest,
} from "@/types/Appointment";

export function useAppointmentManager() {
  const { callApi, loading, setIsLoading } = useApiService();

  const getAppointments = useCallback(async (): Promise<Appointment[]> => {
    setIsLoading(true);
    try {
      const response = await callApi("get", "appointments");
      return Array.isArray(response?.data) ? response.data : [];
    } finally {
      setIsLoading(false);
    }
  }, [callApi, setIsLoading]);

  const getAppointmentById = useCallback(
    async (id: string): Promise<Appointment | null> => {
      setIsLoading(true);
      try {
        const response = await callApi("get", `appointments/${id}`);
        return response?.data ?? null;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const confirmAppointment = useCallback(
    async (id: string, data: ConfirmAppointmentRequest): Promise<Appointment> => {
      setIsLoading(true);
      try {
        const response = await callApi("post", `appointments/${id}/confirm`, data);
        return response?.data;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const cancelAppointment = useCallback(
    async (id: string, data: CancelAppointmentRequest): Promise<Appointment> => {
      setIsLoading(true);
      try {
        const response = await callApi("post", `appointments/${id}/cancel`, data);
        return response?.data;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  const convertAppointment = useCallback(
    async (id: string, data: ConvertAppointmentRequest): Promise<Appointment> => {
      setIsLoading(true);
      try {
        const response = await callApi("post", `appointments/${id}/convert`, data);
        return response?.data;
      } finally {
        setIsLoading(false);
      }
    },
    [callApi, setIsLoading]
  );

  return {
    loading,
    getAppointments,
    getAppointmentById,
    confirmAppointment,
    cancelAppointment,
    convertAppointment,
  };
}
