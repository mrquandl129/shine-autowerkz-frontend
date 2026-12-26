"use client";

import { useEffect, useRef } from "react";
import type { CustomerDTO, VehicleDTO } from "@/types/OrderResponse";
import VehicleInfo from "./ui/VehicleInfo";
import { useVehicleManager } from "@/shared/hooks/order/useVehicleInfo";

interface Props {
  value: VehicleDTO;
  onChange: (v: VehicleDTO) => void;
  customer?: CustomerDTO;
  /** Called whenever this vehicle's plate is blocked (belongs to another customer) or unblocked. */
  onBlockChange?: (blocked: boolean) => void;
  /**
   * Biển số đã thuộc về khách hàng `ownerId`: trả về khách đó (kèm danh sách xe)
   * sau khi đã chọn làm khách của form, để khối này chọn đúng xe.
   */
  onOwnerFound?: (plate: string, ownerId: string) => Promise<CustomerDTO | null>;
}

const normalizePlate = (plate: string) => plate.replace(/[^a-z0-9]/gi, "").toUpperCase();

export default function VehicleInfoSection({
  value,
  onChange,
  customer,
  onBlockChange,
  onOwnerFound,
}: Props) {
  const {
    vehicle,
    brandOptions,
    modelOptions,
    loadingBrands,
    loadingModels,
    selectedBrand,
    plateError,
    plateBlocked,
    excludePlate,
    handleLicensePlateChange,
    validateLicensePlate,
    handleBrandSelect,
    handleModelSelect,
    selectExistingVehicle,
    handleVehicleLinked,
    handleTransferRequested,
    handlePlateConfirmed,
  } = useVehicleManager(value, customer);

  const prevVehicleRef = useRef<VehicleDTO | null>(null);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (!vehicle) return;
    const prev = prevVehicleRef.current;
    const hasChanged =
      !prev ||
      prev.id !== vehicle.id ||
      prev.licensePlate !== vehicle.licensePlate ||
      prev.brandCode !== vehicle.brandCode ||
      prev.modelCode !== vehicle.modelCode ||
      prev.size !== vehicle.size;
    if (hasChanged) {
      prevVehicleRef.current = vehicle;
      onChangeRef.current(vehicle);
    }
  }, [vehicle]);

  const onBlockChangeRef = useRef(onBlockChange);
  useEffect(() => {
    onBlockChangeRef.current = onBlockChange;
  });
  useEffect(() => {
    onBlockChangeRef.current?.(plateBlocked);
  }, [plateBlocked]);

  const handleUseOwner = async (plate: string, ownerId: string) => {
    const findIn = (c?: CustomerDTO | null) =>
      c?.vehicles?.find((v) => normalizePlate(v.licensePlate) === normalizePlate(plate));
    // Xe có sẵn trong danh sách của khách đang chọn → dùng luôn, không cần gọi API
    let matched = customer?.id === ownerId ? findIn(customer) : undefined;
    if (!matched && onOwnerFound) matched = findIn(await onOwnerFound(plate, ownerId));
    if (matched && matched.id !== vehicle.id) selectExistingVehicle(matched);
  };

  return (
    <VehicleInfo
      vehicle={vehicle}
      customerVehicles={customer?.vehicles ?? []}
      brandOptions={brandOptions.map((option) => ({
        ...option,
        label: option.label ?? "",
      }))}
      modelOptions={modelOptions}
      loadingBrands={loadingBrands}
      loadingModels={loadingModels}
      selectedBrandCode={selectedBrand?.code ?? ""}
      plateError={plateError}
      excludePlate={excludePlate}
      // handlers
      onLicenseChange={handleLicensePlateChange}
      onLicenseBlur={validateLicensePlate}
      onBrandChange={handleBrandSelect}
      onModelChange={handleModelSelect}
      onSelectExisting={selectExistingVehicle}
      onVehicleLinked={handleVehicleLinked}
      onPlateConfirmed={handlePlateConfirmed}
      onTransferRequested={handleTransferRequested}
      currentCustomerId={customer?.id || undefined}
      onUseOwner={handleUseOwner}
      canAdoptOwner={!!onOwnerFound}
    />
  );
}
