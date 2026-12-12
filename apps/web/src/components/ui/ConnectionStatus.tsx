import React from 'react';
import type { ConnectionStatus as ConnectionStatusType } from '@game/protocol';
import { ArcadeIcon } from '../illustrations/ArcadeIcon';

interface ConnectionStatusProps {
  status: ConnectionStatusType;
  isSimulated?: boolean;
}

export const ConnectionStatus: React.FC<ConnectionStatusProps> = ({ status, isSimulated = false }) => {
  const isConnected = status === 'CONNECTED';
  return (
    <span
      role="status"
      aria-live="polite"
      className={isConnected ? 'badge badge--emerald' : 'badge badge--coral'}
      title={
        isConnected
          ? isSimulated
            ? 'Kết nối trực tuyến ổn định (lớp dịch vụ mô phỏng cục bộ)'
            : 'Đã kết nối máy chủ giải đấu'
          : 'Mất kết nối mạng · Đồng hồ của vòng vẫn đang chạy'
      }
    >
      <ArcadeIcon name={isConnected ? 'wifi' : 'wifi-off'} size={15} />
      <span className="hide-on-compact-mobile">{isConnected ? 'Đã kết nối' : 'Đang kết nối lại…'}</span>
      <span className="show-on-compact-mobile">{isConnected ? 'Online' : 'Mất mạng'}</span>
    </span>
  );
};
