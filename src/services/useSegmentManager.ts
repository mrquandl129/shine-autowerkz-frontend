"use client";

import { useCallback, useState } from "react";
import api from "@/config/axiosInstance";
import type {
  CustomerSegment,
  SegmentPreview,
  SegmentDashboard,
  CustomerWithSegments,
  SegmentBadge,
} from "@/types/Segment";

function unwrap<T>(value: T | { data?: T }): T {
  if (value && typeof value === "object" && "data" in value && "success" in value) {
    return (value as { data?: T }).data as T;
  }
  return value as T;
}

export function useSegmentManager() {
  const [segments, setSegments] = useState<CustomerSegment[]>([]);
  const [customers, setCustomers] = useState<CustomerWithSegments[]>([]);
  const [dashboard, setDashboard] = useState<SegmentDashboard | null>(null);
  const [preview, setPreview] = useState<SegmentPreview | null>(null);
  const [loading, setLoading] = useState(false);

  const getAllSegments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("customer-segments");
      const data = unwrap<CustomerSegment[]>(res.data);
      setSegments(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Failed to load segments", e);
      setSegments([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const createSegment = useCallback(async (data: any) => {
    const res = await api.post("customer-segments", data);
    return unwrap<CustomerSegment>(res.data);
  }, []);

  const updateSegment = useCallback(async (id: number, data: any) => {
    const res = await api.patch(`customer-segments/${id}`, data);
    return unwrap<CustomerSegment>(res.data);
  }, []);

  const deleteSegment = useCallback(async (id: number) => {
    await api.delete(`customer-segments/${id}`);
  }, []);

  const previewSegment = useCallback(async (data: any) => {
    setLoading(true);
    try {
      const res = await api.post("customer-segments/preview", data);
      const p = unwrap<SegmentPreview>(res.data);
      const safe = p ? {
        ...p,
        matchCount: p.matchCount ?? 0,
        customers: Array.isArray(p.customers) ? p.customers : [],
      } : null;
      setPreview(safe);
      return safe as SegmentPreview;
    } catch (e) {
      console.error("Failed to preview segment", e);
      setPreview(null);
      return null as unknown as SegmentPreview;
    } finally {
      setLoading(false);
    }
  }, []);

  const recomputeAll = useCallback(async () => {
    await api.post("customer-segments/recompute");
  }, []);

  const getDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("customer-segments/dashboard");
      const d = unwrap<SegmentDashboard>(res.data);
      setDashboard(d ? {
        segments: Array.isArray(d.segments) ? d.segments : [],
        topSpenders: Array.isArray(d.topSpenders) ? d.topSpenders : [],
        atRiskCustomers: Array.isArray(d.atRiskCustomers) ? d.atRiskCustomers : [],
      } : null);
    } catch (e) {
      console.error("Failed to load segment dashboard", e);
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const getCustomersWithSegments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("customer-segments/customers");
      const data = unwrap<CustomerWithSegments[]>(res.data);
      setCustomers(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Failed to load customers with segments", e);
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    segments, customers, dashboard, preview, loading,
    getAllSegments, createSegment, updateSegment, deleteSegment,
    previewSegment, recomputeAll, getDashboard, getCustomersWithSegments,
  };
}
