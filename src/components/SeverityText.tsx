import { AlertOctagon, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import type { DamageClassification, PriorityLevel } from '../types/disaster.ts';

export function PriorityText({ level }: { level: PriorityLevel }) {
  if (level === 'Critical') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <AlertOctagon className="w-3.5 h-3.5 text-red-600 shrink-0" />
        Critical
      </span>
    );
  }
  if (level === 'High') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-orange-600 shrink-0" />
        High
      </span>
    );
  }
  if (level === 'Medium') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
        <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        Medium
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      Low
    </span>
  );
}

export function DamageText({ classification }: { classification: DamageClassification }) {
  if (classification === 'Possible severe damage') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
        <AlertOctagon className="w-3.5 h-3.5 text-red-600 shrink-0" />
        {classification}
      </span>
    );
  }
  if (classification === 'Possible moderate damage') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-orange-700">
        <AlertTriangle className="w-3.5 h-3.5 text-orange-600 shrink-0" />
        {classification}
      </span>
    );
  }
  if (classification === 'Possible minor damage') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
        <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        {classification}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      {classification}
    </span>
  );
}
