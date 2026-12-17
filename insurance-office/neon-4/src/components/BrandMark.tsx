import React from 'react';

export const BrandMark: React.FC<{ size?: number; inverted?: boolean }> = ({
  size = 28,
  inverted = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect
      width="32"
      height="32"
      rx="7"
      fill={inverted ? '#23523D' : '#1B4332'}
    />
    <path
      d="M16 5.5L9.5 14.5H13.4L8.5 21.5H23.5L18.6 14.5H22.5L16 5.5Z"
      fill="#DCECE3"
    />
    <path
      d="M6.5 25.2C9.8 23.7 12.7 26.7 16 25.2C19.3 23.7 22.2 26.7 25.5 25.2"
      stroke="#8BBFA7"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);
