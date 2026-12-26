"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useRouter } from "next/dist/client/components/navigation";

import Header from "./components/header";
import { OrderResponseDTO } from "@/types/OrderResponse";
import { useOrderManager } from "@/services/useOrderManager";
import OrderTable from "./components/order-table";
import LoadingPage from "../../../loading";
import SearchTable from "./components/sreach";
import BulkPaymentBar from "./components/BulkPaymentBar";
import ConfirmBulkPaymentDialog from "./components/ConfirmBulkPaymentDialog";
import InvoiceImageDialog from "@/shared/components/order/InvoiceImageDialog";
import { useBulkPayment, DateFilterType, DateRange } from "@/shared/hooks/order/useBulkPayment";

const SEARCH_DEBOUNCE_MS = 400;

const toIsoDate = (date: Date) => date.toISOString().split("T")[0];

function resolveDateRange(filter: DateFilterType, customRange: DateRange): DateRange | null {
  const now = new Date();
  switch (filter) {
    case "today": {
      const today = toIsoDate(now);
      return { from: today, to: today };
    }
    case "week": {
      const monday = new Date(now);
      monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return { from: toIsoDate(monday), to: toIsoDate(sunday) };
    }
    case "month":
      return {
        from: toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1)),
        to: toIsoDate(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
      };
    case "custom":
      return customRange.from && customRange.to ? customRange : null;
    default:
      return null;
  }
}

export default function WashServiceTable() {
  const [data, setData] = useState<OrderResponseDTO[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(10);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { getOrdersPage } = useOrderManager();
  const [selectedFilter, setSelectedFilter] = useState<
    "payment" | "time" | null
  >(null);
  const router = useRouter();
  const [imageOrderId, setImageOrderId] = useState<string | null>(null);

  // Vừa tạo hoá đơn xong (?image=<id>): mở ảnh một lần rồi bỏ tham số để tải lại trang không mở lại
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("image");
    if (!id) return;
    setImageOrderId(id);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);
  const requestIdRef = useRef(0);
  const refreshRef = useRef<() => Promise<void>>(async () => {});

  // Bulk Payment (refresh is wired through a ref because it depends on filters owned by the hook)
  const bulkPayment = useBulkPayment(data, () => refreshRef.current());

  const dateRange = useMemo(
    () => resolveDateRange(bulkPayment.dateFilter, bulkPayment.customRange),
    [bulkPayment.dateFilter, bulkPayment.customRange]
  );

  const refreshData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setError(null);
    try {
      const result = await getOrdersPage({
        page: currentPage - 1,
        size: itemsPerPage,
        search: debouncedSearch,
        dateFrom: dateRange?.from,
        dateTo: dateRange?.to,
        sort: selectedFilter,
      });
      // Ignore responses that arrive after a newer request was issued.
      if (requestId !== requestIdRef.current) return;
      const transformed = result.content
        .filter((order) => !order.deleteFlag)
        .map((order) => ({
          ...order,
          customer: order.customer
            ? {
                ...order.customer,
                customerName: order.customer.name ?? "Khách lẻ",
                phone: order.customer.phone ?? "",
              }
            : { id: "", name: "Khách lẻ", phone: "", customerName: "Khách lẻ" },
        }));
      setData(transformed);
      setTotalPages(result.totalPages);
      setTotalElements(result.totalElements);
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      console.error("Lỗi khi gọi API danh sách hóa đơn:", error);
      setError("Không thể tải danh sách hóa đơn. Vui lòng thử lại.");
    } finally {
      if (requestId === requestIdRef.current) setHasLoaded(true);
    }
  }, [getOrdersPage, currentPage, itemsPerPage, debouncedSearch, dateRange, selectedFilter]);

  refreshRef.current = refreshData;

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedFilter, dateRange]);

  const currentData = data;

  // Reset to first page when search term changes
  const handleSearch = (term: string) => {
    setSearchTerm(term);
    setCurrentPage(1);
  };

  // Handle items per page change
  const handleItemsPerPageChange = (value: string) => {
    setItemsPerPage(Number(value));
    setCurrentPage(1);
  };

  // Pagination handlers
  const goToFirstPage = () => setCurrentPage(1);
  const goToLastPage = () => setCurrentPage(totalPages);
  const goToPreviousPage = () => setCurrentPage(Math.max(1, currentPage - 1));
  const goToNextPage = () =>
    setCurrentPage(Math.min(totalPages, currentPage + 1));
  const goToPage = (page: number) => setCurrentPage(page);

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      const startPage = Math.max(1, currentPage - 2);
      const endPage = Math.min(totalPages, startPage + maxVisiblePages - 1);

      for (let i = startPage; i <= endPage; i++) {
        pages.push(i);
      }
    }

    return pages;
  };

  // Handle navigation to create order page
  const handleNavigate = () => {
    setIsNavigating(true);
    router.push("/order/create");
  };
  const [isNavigating, setIsNavigating] = useState(false);

  if (!hasLoaded || isNavigating) {
    return <LoadingPage />;
  }

  if (error) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <p>{error}</p>
        <button
          type="button"
          className="rounded-md border px-4 py-2 text-foreground hover:bg-muted"
          onClick={refreshData}
        >
          Thử lại
        </button>
      </div>
    );
  }

  return (
    <div className="w-full absolute">
      <Header></Header>
      <div className="w-full ">
        <SearchTable
          handleNavigate={handleNavigate}
          isNavigating={isNavigating}
          searchTerm={searchTerm}
          handleSearch={handleSearch}
          selectedFilter={selectedFilter}
          setSelectedFilter={setSelectedFilter}
        />

        {/* Bulk Payment Bar */}
        <BulkPaymentBar
          selectedCount={bulkPayment.selectedCount}
          selectedTotalPrice={bulkPayment.selectedTotalPrice}
          dateFilter={bulkPayment.dateFilter}
          customRange={bulkPayment.customRange}
          onDateFilterChange={bulkPayment.handleDateFilterChange}
          onCustomRangeChange={bulkPayment.handleCustomRangeChange}
          onMarkAsPaid={bulkPayment.openConfirm}
          onClearSelection={bulkPayment.clearSelection}
        />

        {/* Confirm Dialog */}
        <ConfirmBulkPaymentDialog
          isOpen={bulkPayment.isConfirmOpen}
          isProcessing={bulkPayment.isProcessing}
          selectedCount={bulkPayment.selectedCount}
          selectedTotalPrice={bulkPayment.selectedTotalPrice}
          onConfirm={bulkPayment.executeBulkPayment}
          onCancel={bulkPayment.closeConfirm}
        />

        <InvoiceImageDialog orderId={imageOrderId} onClose={() => setImageOrderId(null)} />

        <OrderTable
          onExportImage={setImageOrderId}
          data={currentData}
          itemsPerPage={itemsPerPage}
          totalPages={totalPages}
          totalElements={totalElements}
          currentPage={currentPage}
          handleItemsPerPageChange={handleItemsPerPageChange}
          goToFirstPage={goToFirstPage}
          goToPreviousPage={goToPreviousPage}
          goToNextPage={goToNextPage}
          goToLastPage={goToLastPage}
          goToPage={goToPage}
          getPageNumbers={getPageNumbers}
          selectedIds={bulkPayment.selectedIds}
          onToggleSelect={bulkPayment.toggleSelect}
          onToggleSelectAll={bulkPayment.toggleSelectAll}
        />
      </div>
    </div>
  );
}
