const STYLE_MAP = {
  ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PAID: "bg-emerald-50 text-emerald-700 border-emerald-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  RECONCILED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MATCHED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  PENDING_REVIEW: "bg-amber-50 text-amber-700 border-amber-200",
  GENERATED: "bg-amber-50 text-amber-700 border-amber-200",
  VARIANCE: "bg-orange-50 text-orange-700 border-orange-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
  LOCKED: "bg-gray-100 text-gray-700 border-gray-200",
};

export default function StatusBadge({ status }) {
  const key = String(status || "").toUpperCase();
  const cls = STYLE_MAP[key] || "bg-gray-100 text-gray-700 border-gray-200";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${cls}`}>
      {key.replace(/_/g, " ")}
    </span>
  );
}
