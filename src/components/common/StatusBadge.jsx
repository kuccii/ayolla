import React from "react";

export default function StatusBadge({ value, styles, className = "" }) {
  const cls = styles?.[value] || "bg-slate-100 text-slate-600 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border capitalize ${cls} ${className}`}
    >
      {(value || "").replace(/_/g, " ")}
    </span>
  );
}