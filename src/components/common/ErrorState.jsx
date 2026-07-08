import React from "react";
import { AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-20 px-6">
      <div className="w-14 h-14 rounded-2xl bg-rose-50 flex items-center justify-center mb-5">
        <AlertCircle className="w-7 h-7 text-rose-400" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900">Something went wrong</h3>
      <p className="text-sm text-slate-500 mt-1.5 max-w-sm">
        {message || "We couldn't load this data. Please try again."}
      </p>
      {onRetry && (
        <Button onClick={onRetry} className="mt-6">
          Try again
        </Button>
      )}
    </div>
  );
}