import { CheckCircle2, Clock, Cpu, Play } from 'lucide-react';
import { useState } from 'react';
import type { AssessmentRecord } from '../types/disaster.ts';

interface AgentsPageProps {
  assessments: AssessmentRecord[];
  activeAssessment: AssessmentRecord;
  onSelectAssessment: (id: string) => void;
  onRerunAgents: (id: string) => Promise<void>;
}

export function AgentsPage({
  assessments,
  activeAssessment,
  onSelectAssessment,
  onRerunAgents,
}: AgentsPageProps) {
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    setRunning(true);
    try {
      await onRerunAgents(activeAssessment.id);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Agentic AI Workflow Pipeline
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Six specialized modular agents coordinate visual interpretation, surface damage
            evaluation, spatial reasoning, triage prioritization, and response planning.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select Assessment"
            value={activeAssessment.id}
            onChange={(e) => onSelectAssessment(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg max-w-xs"
          >
            {assessments.map((a) => (
              <option key={a.id} value={a.id}>
                {a.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-2 px-4 py-2 bg-teal-700 hover:bg-teal-600 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {running ? 'Executing 6-Agent Pipeline...' : 'Execute Live Agent Pipeline'}
          </button>
        </div>
      </div>

      {/* Pipeline Progress Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Active Incident: <strong className="text-slate-900">{activeAssessment.title}</strong>
          </span>
          <span>
            Engine: <strong className="text-slate-900">{activeAssessment.analysisMode}</strong>
          </span>
        </div>
      </div>

      {/* 6 Specialized Agent Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {activeAssessment.agents.map((agent) => {
          const isRunningNow = running;
          return (
            <div
              key={agent.id}
              className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-medium text-teal-700">
                      0{agent.stepOrder}. {agent.role}
                    </div>
                    <h2 className="font-display text-base font-bold text-slate-900 mt-0.5">
                      {agent.name}
                    </h2>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold whitespace-nowrap ${
                      isRunningNow
                        ? 'text-amber-700'
                        : agent.status === 'Completed'
                        ? 'text-emerald-700'
                        : 'text-slate-600'
                    }`}
                  >
                    {isRunningNow ? (
                      <>
                        <Clock className="w-3.5 h-3.5 animate-spin" />
                        Running
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {agent.status}
                      </>
                    )}
                  </span>
                </div>

                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-700">Input</div>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">{agent.inputSummary}</p>
                  </div>

                  <div>
                    <div className="font-semibold text-slate-700">Output</div>
                    <p className="text-slate-900 font-medium mt-0.5 leading-relaxed">
                      {agent.outputSummary}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <div className="font-semibold text-slate-700">Reasoning Summary</div>
                    <p className="text-slate-600 mt-0.5 leading-relaxed">
                      {agent.reasoningSummary}
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500 font-mono">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="w-3 h-3" />
                  {agent.modelUsed}
                </span>
                <span>{agent.durationMs} ms</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
