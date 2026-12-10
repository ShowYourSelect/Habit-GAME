import React from 'react';

interface RankEmblemProps {
  rankLevel: number;
  size?: number;
}

export const RankEmblem: React.FC<RankEmblemProps> = ({ rankLevel, size = 56 }) => {
  const accentColors = [
    '#71717A', // 1: Новобранец
    '#10B981', // 2: Стойкий
    '#F59E0B', // 3: Крепыш
    '#EA580C', // 4: Тяжеловес
    '#0EA5E9', // 5: Железный каркас
    '#6366F1', // 6: Силовой резерв
    '#14B8A6', // 7: Сталь и масса
    '#F43F5E', // 8: Титан базы
    '#FBBF24', // 9: Несокрушимый
    '#FFFFFF', // 10: Легенда дисциплины
  ];

  const accent = accentColors[Math.min(accentColors.length - 1, Math.max(0, rankLevel - 1))];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="4"
        y="4"
        width="56"
        height="56"
        rx="14"
        className="fill-zinc-950 dark:fill-[#111114]"
      />
      <rect
        x="6"
        y="6"
        width="52"
        height="52"
        rx="12"
        stroke={accent}
        strokeWidth="2"
        strokeOpacity="0.6"
      />
      <rect x="18" y="44" width="28" height="4.5" rx="2.25" fill={accent} />
      <path
        d="M25 22C25 18.134 28.134 15 32 15C35.866 15 39 18.134 39 22V25H44C45.657 25 47 26.343 47 28V38C47 39.657 45.657 41 44 41H20C18.343 41 17 39.657 17 38V28C17 26.343 18.343 25 20 25H25V22ZM29 25H35V22C35 20.343 33.657 19 32 19C30.343 19 29 20.343 29 22V25Z"
        fill="#FAFAFA"
      />
      {rankLevel >= 2 && <circle cx="32" cy="33" r="3.5" fill={accent} />}
      {rankLevel >= 4 && (
        <>
          <circle cx="22" cy="33" r="1.8" fill={accent} />
          <circle cx="42" cy="33" r="1.8" fill={accent} />
        </>
      )}
      {rankLevel >= 6 && (
        <path
          d="M26 11L32 7.5L38 11"
          stroke={accent}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {rankLevel >= 9 && (
        <circle cx="32" cy="11" r="2" fill={accent} />
      )}
    </svg>
  );
};
