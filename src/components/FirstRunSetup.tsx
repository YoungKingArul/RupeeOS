import React from 'react';
import {ArrowRight, FileSpreadsheet, ShieldCheck, Sparkles} from 'lucide-react';

interface FirstRunSetupProps {
  onStartFresh: () => void;
  onStartWithSample: () => void;
}

export const FirstRunSetup: React.FC<FirstRunSetupProps> = ({
  onStartFresh,
  onStartWithSample,
}) => {
  return (
    <div className="min-h-screen bg-[#F7F8FA] flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl space-y-8">
        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-slate-900 mx-auto">
            <img
              src="/icon.svg"
              alt="RupeeOS"
              className="w-8 h-8 rounded-lg"
            />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Welcome to RupeeOS
          </h1>
          <p className="text-sm sm:text-base text-slate-600 max-w-lg mx-auto leading-relaxed">
            Bring your Indian bank balances, UPI spends, and credit cards into
            one private dashboard. Your files are read directly on your device
            and never uploaded to a server.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={onStartFresh}
            className="text-left rounded-2xl bg-white border-2 border-emerald-600 p-6 hover:bg-emerald-50/30 transition-colors flex flex-col justify-between gap-6"
          >
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Start Fresh
                </h2>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  Begin with a completely empty dashboard and import your own
                  bank PDF statements, CSVs, or Android SMS &amp; WhatsApp
                  backups.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700">
              <span>Start with empty dashboard</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>

          <button
            type="button"
            onClick={onStartWithSample}
            className="text-left rounded-2xl bg-white border border-slate-200 p-6 hover:border-slate-300 transition-colors flex flex-col justify-between gap-6"
          >
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Explore with Sample Data
                </h2>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  Preview how accounts, spending charts, and category budgets
                  look using example Indian bank figures. Clear it anytime in
                  one click.
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700">
              <span>Load sample preview</span>
              <ArrowRight className="w-4 h-4" />
            </span>
          </button>
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            100% private on-device storage · You can clear or export your data
            at any time
          </span>
        </div>
      </div>
    </div>
  );
};
