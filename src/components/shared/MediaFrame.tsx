import { useState } from 'react';
import { Shield } from 'lucide-react';

interface MediaFrameProps {
  src: string;
  alt: string;
  className?: string;
  overlayClassName?: string;
  children?: React.ReactNode;
}

export function MediaFrame({ src, alt, className = '', overlayClassName = '', children }: MediaFrameProps) {
  const [failed, setFailed] = useState(false);
  const isBackdrop = Boolean(children);

  return (
    <div className={`relative overflow-hidden bg-[#111720] ${className}`}>
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={isBackdrop ? 'absolute inset-0 h-full w-full object-cover object-center' : 'h-full w-full object-cover object-center'}
        />
      ) : (
        <div
          className={`${isBackdrop ? 'absolute inset-0' : ''} flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0f1f1b] via-[#111720] to-[#0b0f14] text-emerald-500/40`}
        >
          <Shield className="h-12 w-12" />
        </div>
      )}
      {overlayClassName && <div className={`pointer-events-none absolute inset-0 ${overlayClassName}`} />}
      {children}
    </div>
  );
}
