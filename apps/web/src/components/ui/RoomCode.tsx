import React, { useState } from 'react';
import { ArcadeIcon } from '../illustrations/ArcadeIcon';
import { Button } from './Button';

interface RoomCodeProps {
  code: string;
  compact?: boolean;
}

export const RoomCode: React.FC<RoomCodeProps> = ({ code, compact = false }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback cho trình duyệt hạn chế clipboard
      const input = document.createElement('input');
      input.value = code;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="room-code-box"
      style={compact ? { padding: '8px 12px', gap: '10px' } : undefined}
      aria-label={`Mã phòng tham gia ${code}`}
    >
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
          Mã phòng
        </span>
        <span
          className="room-code-box__digits"
          style={compact ? { fontSize: '1.35rem', letterSpacing: '0.12em' } : undefined}
        >
          {code}
        </span>
      </div>
      <Button
        variant={copied ? 'success' : 'secondary'}
        size="sm"
        onClick={handleCopy}
        leftIcon={<ArcadeIcon name={copied ? 'check' : 'copy'} size={17} />}
        aria-label={`Sao chép mã phòng ${code}`}
      >
        {copied ? 'Đã chép!' : 'Sao chép'}
      </Button>
    </div>
  );
};
