"use client";

import { useState, useCallback } from "react";
import api from "@/config/axiosInstance";
import { CarSize, CreateCarSizeRequest } from "@/types/CarSize";

function unwrap<T>(body: T | { success: boolean; data: T }): T {
  return body && typeof body === "object" && "success" in body && "data" in body
    ? body.data : body as T;
}

export function useCarSizeManager() {
  const [carSizes, setCarSizes] = useState<CarSize[]>([]);
  const [loading, setLoading] = useState(false);

  const getAllCarSizes = useCallback(async () => {
    setLoading(true);
    try {
      // Alpha Wash returns the list directly. Shared axios also adds the
      // configured base URL and current JWT header.
      const response = await api.get("vehicles/size");
      const result = unwrap<CarSize[]>(response.data);
      const data = Array.isArray(result) ? result : [];
      setCarSizes(data);
      return data;
    } catch (error) {
      console.error(error);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  const addCarSize = async (newData: Omit<CarSize, "id" | "brandCode" | "brandName" | "modelName">) => {
    throw new Error("Alpha Wash does not expose a client-compatible create size flow");
  };

  const createCarSize = async (newData: CreateCarSizeRequest) => {
    setLoading(true);
    try {
      const response = await api.post("vehicles/size/create", newData);
      const created = unwrap<CarSize>(response.data);
      setCarSizes(previous => [...previous, created]);
      return created;
    } finally {
      setLoading(false);
    }
  };

  const updateCarSize = async ( updated: Omit<CarSize, "id" | "brandCode" | "brandName" | "modelName">) => {
    setLoading(true);
  try {
    const response = await api.post("vehicles/size/update", updated);
    const updatedData = unwrap<CarSize>(response.data);

    setCarSizes(prev =>
      prev.map(c => (c.id === updatedData.id ? { ...c, ...updatedData } : c))
    );

    return updatedData;
  } finally {
    setLoading(false);
  }
  };

  const deleteCarSize = async (_id: number) => {
    throw new Error("Alpha Wash does not expose a delete size endpoint");
  };

  return {
    carSizes,
    loading,
    getAllCarSizes,
    addCarSize,
    createCarSize,
    updateCarSize,
    deleteCarSize,
  };
}
