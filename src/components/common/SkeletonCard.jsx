import React from "react";

export function SkeletonStat() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse">
      <div className="flex items-center justify-between mb-3">
        <div className="h-3 w-20 bg-slate-100 rounded" />
        <div className="w-8 h-8 rounded-lg bg-slate-100" />
      </div>
      <div className="h-7 w-16 bg-slate-100 rounded" />
      <div className="h-2.5 w-24 bg-slate-50 rounded mt-2" />
    </div>
  );
}

export function SkeletonRow() {
  return (
    <div className="flex items-center justify-between px-5 py-3.5 animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-slate-100 shrink-0" />
        <div className="space-y-2">
          <div className="h-3 w-32 bg-slate-100 rounded" />
          <div className="h-2.5 w-24 bg-slate-50 rounded" />
        </div>
      </div>
      <div className="h-5 w-16 bg-slate-100 rounded-full" />
    </div>
  );
}

export function SkeletonList({ rows = 5 }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, i) => <SkeletonRow key={i} />)}
    </div>
  );
}

export function SkeletonGrid({ cards = 4 }) {
  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
      {Array.from({ length: cards }).map((_, i) => (
        <div key={i} className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse">
          <div className="flex items-start justify-between mb-4">
            <div className="w-11 h-11 rounded-xl bg-slate-100" />
            <div className="h-5 w-16 bg-slate-100 rounded-full" />
          </div>
          <div className="h-4 w-32 bg-slate-100 rounded mb-2" />
          <div className="h-3 w-20 bg-slate-50 rounded" />
        </div>
      ))}
    </div>
  );
}