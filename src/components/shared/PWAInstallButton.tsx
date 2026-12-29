import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  compact?: boolean;
}

export function PWAInstallButton({ className = '', compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={
          className ||
          `flex w-full items-center justify-center gap-2 rounded-lg border border-sky-500/45 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 transition-colors whitespace-nowrap shrink-0`
        }
        title="Install Touchline onto your Android home screen or desktop"
      >
        {isAndroid ? <Smartphone className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
        {compact ? 'Install' : isInstallable ? 'Install App' : isAndroid ? 'Install on Android' : 'Get App (Android)'}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-xl border border-zinc-700 bg-[#111720] p-6 text-zinc-100 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-bold tracking-wide text-zinc-100">
                    Install Touchline on {isIOS ? 'iPhone / iPad' : 'Android'}
                  </h3>
                  <p className="text-[11px] text-zinc-400">Full-screen offline app · No app store required</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100"
                aria-label="Close install instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-zinc-300 leading-relaxed list-decimal list-inside">
                <li>Open Touchline in <strong>Safari</strong>.</li>
                <li>Tap the <strong>Share</strong> icon in the browser toolbar.</li>
                <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong> to launch Touchline full-screen.</li>
              </ol>
            ) : (
              <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                <ol className="space-y-2 list-decimal list-inside">
                  <li>
                    Open the <strong>Shared App URL</strong> directly in <strong>Chrome</strong> on your Android phone (outside preview frames).
                  </li>
                  <li>
                    Tap the browser menu (<strong>⋮</strong>) in the top right corner.
                  </li>
                  <li>
                    Tap <strong>Install app</strong> (or <strong>Add to Home screen</strong>) and confirm.
                  </li>
                </ol>
                <div className="rounded-lg border border-zinc-800 bg-[#0b0f14] p-3 text-[11px] text-zinc-400">
                  <div className="font-semibold text-emerald-300 mb-1">Need a standalone .apk file?</div>
                  Once installed/published, you can paste the app&apos;s public HTTPS URL into{' '}
                  <span className="font-mono text-zinc-200">pwabuilder.com</span> to package this PWA as a signed Android APK / AAB.
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
