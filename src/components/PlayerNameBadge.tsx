import React from 'react';
import { Crown } from 'lucide-react';
import { isVipPlayer } from '../utils/socialAndMultiplayer';

interface PlayerNameBadgeProps {
  name: string;
  level?: number;
  isVip?: boolean;
  className?: string;
  nameClassName?: string;
  compact?: boolean;
}

export const PlayerNameBadge: React.FC<PlayerNameBadgeProps> = ({
  name,
  level = 1,
  isVip,
  className = '',
  nameClassName = '',
  compact = false,
}) => {
  const showVip = Boolean(isVip || isVipPlayer(level));

  return (
    <span className={`inline-flex items-center gap-1.5 min-w-0 ${className}`}>
      <span className={`truncate ${showVip ? 'shining-golden-name' : ''} ${nameClassName}`}>
        {name}
      </span>
      {showVip && (
        <span
          data-testid="vip-crown-badge"
          dir="ltr"
          title="Level 100 VIP Champion"
          className={`inline-flex items-center gap-1 rounded-md bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-slate-950 font-black uppercase tracking-wider shadow-sm shadow-amber-500/30 shrink-0 animate-crown-pulse ${
            compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
          }`}
        >
          <Crown className={compact ? 'w-2.5 h-2.5 fill-slate-950' : 'w-3 h-3 fill-slate-950'} />
          <span>VIP</span>
        </span>
      )}
    </span>
  );
};
