import React from 'react';
import { AlertCircle, Loader2, Send, Sparkles } from 'lucide-react';
import type { AiStatus } from '../../types';
import { SectionCard } from '../common/SectionCard';

const EXAMPLE_PROMPTS = [
  'Patil sir is on leave after 11.',
  'Lab 2 computers are down today.',
  'Room 302 is unavailable from 12 to 1.',
  'Kulkarni sir is unavailable today.',
  'Patil sir won\'t be available post 11.',
  'Patil sir is on leave',
];

interface DisruptionInputPanelProps {
  message: string;
  onChangeMessage: (val: string) => void;
  onAnalyze: (text?: string) => void;
  loading: boolean;
  error: string | null;
  aiStatus?: AiStatus;
}

export const DisruptionInputPanel: React.FC<DisruptionInputPanelProps> = ({
  message,
  onChangeMessage,
  onAnalyze,
  loading,
  error,
  aiStatus,
}) => {
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAnalyze();
  };

  return (
    <SectionCard
      title="AI Disruption Reporting"
      badge={aiStatus?.configured ? 'GEMINI AI' : 'FALLBACK PARSER'}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="disruption-input" className="block text-sm font-semibold text-gray-800 mb-1.5">
            Describe the disruption in everyday language
          </label>
          <p className="text-xs text-gray-500 mb-2.5">
            Mention the faculty member, classroom, or lab and the affected time window. If information is missing or ambiguous, ClassRescue will ask for clarification instead of guessing.
          </p>
          <textarea
            id="disruption-input"
            rows={4}
            value={message}
            onChange={(e) => onChangeMessage(e.target.value)}
            placeholder='Example: "Patil sir is on leave after 11 AM." or "Lab 2 computers are down today."'
            className="rscoe-input resize-y min-h-[104px] text-sm leading-relaxed"
            disabled={loading}
          />
        </div>

        {error && (
          <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-gray-500 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-brand-maroon shrink-0" />
            <span>
              {aiStatus?.configured
                ? `Connected to ${aiStatus.provider} (${aiStatus.model}) · validated by deterministic backend`
                : 'Running deterministic fallback parser (transparent mode — no API key needed)'}
            </span>
          </p>
          <button
            id="analyze-disruption-btn"
            type="submit"
            disabled={loading || !message.trim()}
            className="rscoe-btn-primary shrink-0 px-5 py-2.5"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing Disruption...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Analyze Disruption
              </>
            )}
          </button>
        </div>

        <div className="border-t border-gray-100 pt-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2">
            Try an example prompt (click to load &amp; test)
          </p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={loading}
                onClick={() => {
                  onChangeMessage(prompt);
                  onAnalyze(prompt);
                }}
                className="rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs font-medium text-gray-700 hover:border-brand-maroon/40 hover:bg-brand-maroon/5 hover:text-brand-maroon text-left"
              >
                &ldquo;{prompt}&rdquo;
              </button>
            ))}
          </div>
        </div>
      </form>
    </SectionCard>
  );
};
