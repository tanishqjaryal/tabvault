import React from 'react';
import { CheckCircle2, AlertCircle, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'success' | 'error' | 'info';
}

interface ToastProps {
  toast: ToastMessage | null;
}

export const Toast: React.FC<ToastProps> = ({ toast }) => {
  if (!toast) return null;

  const Icon =
    toast.tone === 'error' ? AlertCircle : toast.tone === 'info' ? Info : CheckCircle2;

  const toneClasses =
    toast.tone === 'error'
      ? 'border-rose-500/50 text-rose-200'
      : toast.tone === 'info'
        ? 'border-sky-500/50 text-sky-200'
        : 'border-emerald-500/50 text-emerald-200';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-xl px-4 py-3 text-sm font-medium shadow-glass glass-modal transition-all duration-200 ${toneClasses}`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="text-primary">{toast.text}</span>
    </div>
  );
};
