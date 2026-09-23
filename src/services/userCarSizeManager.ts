"use client";

import { useState, useCallback } from "react";
import api from "@/config/axiosInstance";
import { CarSize } from "@/types/CarSize";

export function useCarSizeManager() {
  const [carSizes, setCarSizes] = useState<CarSize[]>([]);
  const [loading, setLoading] = useState(false);

  const getAllCarSizes = useCallback(async () => {
    setLoading(true);
    try {
      // Alpha Wash returns the list directly. Shared axios also adds the
      // configured base URL and current JWT header.
      const response = await api.get("vehicles/size");
      const data = Array.isArray(response.data) ? response.data : [];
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

  const updateCarSize = async ( updated: Omit<CarSize, "id" | "brandCode" | "brandName" | "modelName">) => {
    setLoading(true);
  try {
    const response = await api.post("vehicles/size/update", updated);
    const updatedData: CarSize = response.data;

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
    updateCarSize,
    deleteCarSize,
  };
}
