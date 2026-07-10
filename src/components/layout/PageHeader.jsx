import React from "react";

export default function PageHeader({ title, subtitle, children }) {
  return (
    <div className="border-b border-slate-200 bg-white/80 backdrop-blur sticky top-0 z-30">
      <div className="px-5 sm:px-8 py-5 flex items-start sm:items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-slate-900 tracking-tight">{title}</h1>
          {subtitle && <p className="text-sm text-slate-500 mt-1">{subtitle}</p>}
        </div>
        {children && <div className="flex items-center gap-2 flex-col sm:flex-row w-full sm:w-auto">{children}</div>}
      </div>
    </div>
  );
}