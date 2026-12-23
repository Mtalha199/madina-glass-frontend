"use client";
import EstimateFormModal from "./EstimateFormModal";

export default function CreateEstimateModal({ isOpen, onClose, onSuccess }: { isOpen: boolean; onClose: () => void; onSuccess?: () => void }) {
  return <EstimateFormModal isOpen={isOpen} onClose={onClose} onSuccess={onSuccess} />;
}
