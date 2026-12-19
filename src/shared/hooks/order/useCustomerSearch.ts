"use client";

import { useState } from "react";
import { CustomerDTO } from "@/types/OrderResponse";
import { useCustomerManager } from "@/services/useCustomerManager";
import { addToast } from "@heroui/toast";
import { validateCustomerContact } from "@/shared/utils/customerContact";

export function useCustomerSearch(
  onCustomerSelect: (customer: CustomerDTO | null) => void,
  onClose?: () => void
) {
  const { getCustomersByPhoneOrPlate, createCustomer } = useCustomerManager();

  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<CustomerDTO[]>([]);
  const [totalSearchResults, setTotalSearchResults] = useState(0);
  const [isSearching, setIsSearching] = useState(false);

  const [newCustomer, setNewCustomer] = useState<Partial<CustomerDTO>>({
    name: "",
    phone: "",
    zaloName: "",
  });
  const [isCreating, setIsCreating] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Hàm tìm kiếm khách hàng theo số điện thoại hoặc biển số xe
  const search = async () => {
    if (!searchTerm.trim()) return;
    setIsSearching(true);
    try {
      const results = await getCustomersByPhoneOrPlate(searchTerm.trim());
      const processed = Array.isArray(results?.[0]) ? results[0] : results;
      if (!Array.isArray(processed)) return;
      setSearchResults(processed.slice(0, 20));
      setTotalSearchResults(processed.length);
    } catch (err: any) {
      console.error("Search error:", err);
      addToast({
        title: "Lỗi tìm kiếm",
        description: err.message || "Không tìm thấy khách hàng",
        color: "danger",
      });
      setSearchResults([]);
      setTotalSearchResults(0);
    } finally {
      setIsSearching(false);
    }
  };

  // Hàm chọn khách hàng từ kết quả tìm kiếm
  const select = (customer: CustomerDTO | null) => {
    onCustomerSelect(customer);
    onClose?.();
    reset();
  };

  // Hàm tạo khách hàng mới
  const create = async () => {
    if (!newCustomer.name?.trim()) {
      addToast({
        title: "Thiếu thông tin",
        description: "Nhập tên khách hàng.",
        color: "warning",
      });
      return;
    }

    // Khách có thể chỉ có Zalo, không có SĐT
    const contactError = validateCustomerContact(newCustomer);
    if (contactError) {
      setPhoneError(contactError);
      return;
    }

    setIsCreating(true);
    try {
      const created = await createCustomer({
        customerName: (newCustomer.name ?? "").trim(),
        phone: newCustomer.phone?.trim() || undefined,
        zaloName: newCustomer.zaloName?.trim() || undefined,
      });
      if (!created) throw new Error("Không thể tạo khách hàng");
      select({
        id: created.id,
        // API trả CustomerDetailResponse (trường `name`), không phải `customerName`
        name: created.name ?? created.customerName ?? (newCustomer.name ?? "").trim(),
        phone: created.phone ?? "",
        zaloName: created.zaloName,
        zaloContact: created.zaloContact,
        vehicles: created.vehicles || [],
      });
      addToast({
        title: "Thành công",
        description: `Khách hàng ${newCustomer.name} đã được tạo.`,
        color: "success",
      });
    } catch (err: any) {
      addToast({
        title: "Lỗi tạo khách hàng",
        description: err.message || "Vui lòng thử lại.",
        color: "danger",
      });
    } finally {
      setIsCreating(false);
    }
  };

  // Hàm đặt lại trạng thái tìm kiếm và tạo khách hàng
  const reset = () => {
    setSearchTerm("");
    setSearchResults([]);
    setTotalSearchResults(0);
    setNewCustomer({ name: "", phone: "", zaloName: "" });
    setPhoneError(null);
  };

  return {
    searchTerm,
    setSearchTerm,
    searchResults,
    totalSearchResults,
    isSearching,
    search,
    newCustomer,
    setNewCustomer,
    phoneError,
    setPhoneError,
    isCreating,
    create,
    select,
    reset,
  };
}
