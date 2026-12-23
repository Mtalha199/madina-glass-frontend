"use client";
import EstimateFormModal from "./EstimateFormModal";

export default function EditEstimateModal({ isOpen, onClose, onSuccess, estimateId }: { isOpen: boolean; onClose: () => void; onSuccess?: () => void; estimateId?: number | null }) {
  return <EstimateFormModal isOpen={isOpen} onClose={onClose} onSuccess={onSuccess} estimateId={estimateId} />;
}
