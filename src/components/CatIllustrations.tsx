import React from 'react';

export const CatLogoMark: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <rect x="3" y="3" width="42" height="42" rx="14" fill="#FDE8E1" />
    {/* Minimalist viewfinder brackets */}
    <path
      d="M10 16V12C10 10.8954 10.8954 10 12 10H16M32 10H36C37.1046 10 38 10.8954 38 12V16M38 32V36C38 37.1046 37.1046 38 36 38H32M16 38H12C10.8954 38 10 37.1046 10 36V32"
      stroke="#E87A5D"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    {/* Cute cat head silhouette */}
    <path
      d="M15 22L16.5 14.5L21.5 18.5C22.3 18.3 23.1 18.2 24 18.2C24.9 18.2 25.7 18.3 26.5 18.5L31.5 14.5L33 22C34 23.6 34.5 25.4 34.5 27.2C34.5 31.8 29.8 35 24 35C18.2 35 13.5 31.8 13.5 27.2C13.5 25.4 14 23.6 15 22Z"
      fill="#2C221E"
    />
    {/* Inner pink ears */}
    <path d="M16.8 19.5L17.6 16.3L20.3 18.6L16.8 19.5Z" fill="#F4A38E" />
    <path d="M31.2 19.5L30.4 16.3L27.7 18.6L31.2 19.5Z" fill="#F4A38E" />
    {/* Happy curved eyes */}
    <path
      d="M19.2 26.2C19.8 25.2 21.1 25.2 21.7 26.2"
      stroke="#FFFBF7"
      strokeWidth="2"
      strokeLinecap="round"
    />
    <path
      d="M26.3 26.2C26.9 25.2 28.2 25.2 28.8 26.2"
      stroke="#FFFBF7"
      strokeWidth="2"
      strokeLinecap="round"
    />
    {/* Tiny nose */}
    <ellipse cx="24" cy="28.6" rx="1.6" ry="1.2" fill="#F4A38E" />
  </svg>
);

export const PawPrintIcon: React.FC<{ size?: number }> = ({ size = 28 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 36 36"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <ellipse cx="18" cy="22.5" rx="6.8" ry="5.5" fill="currentColor" />
    <ellipse cx="10.5" cy="15.5" rx="2.7" ry="3.4" transform="rotate(-18 10.5 15.5)" fill="currentColor" />
    <ellipse cx="15.4" cy="11.8" rx="2.6" ry="3.5" transform="rotate(-6 15.4 11.8)" fill="currentColor" />
    <ellipse cx="20.8" cy="11.8" rx="2.6" ry="3.5" transform="rotate(6 20.8 11.8)" fill="currentColor" />
    <ellipse cx="25.5" cy="15.5" rx="2.7" ry="3.4" transform="rotate(18 25.5 15.5)" fill="currentColor" />
  </svg>
);

export const PeekingCatArt: React.FC = () => (
  <svg
    width="136"
    height="96"
    viewBox="0 0 136 96"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    {/* Soft cushion shadow */}
    <ellipse cx="68" cy="84" rx="52" ry="7" fill="#F2E6D8" />
    {/* Cat head peeking */}
    <path
      d="M34 62L40 24L57 38C60.5 37.2 64.2 36.8 68 36.8C71.8 36.8 75.5 37.2 79 38L96 24L102 62C104.5 67 105.5 73 104 82H32C30.5 73 31.5 67 34 62Z"
      fill="#FFFDFB"
      stroke="#2C221E"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    {/* Calico orange ear patch */}
    <path d="M40 25L56 38C50 41 44 46 37 51L40 25Z" fill="#F5B290" />
    {/* Soft grey ear patch */}
    <path d="M96 25L80 38C86 41 92 46 99 51L96 25Z" fill="#D9CFC7" />
    {/* Re-stroke outline cleanly */}
    <path
      d="M34 62L40 24L57 38C60.5 37.2 64.2 36.8 68 36.8C71.8 36.8 75.5 37.2 79 38L96 24L102 62"
      stroke="#2C221E"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Big curious eyes */}
    <circle cx="54" cy="57" r="4.5" fill="#2C221E" />
    <circle cx="52.6" cy="55.5" r="1.5" fill="#FFFFFF" />
    <circle cx="82" cy="57" r="4.5" fill="#2C221E" />
    <circle cx="80.6" cy="55.5" r="1.5" fill="#FFFFFF" />
    {/* Rosy cheeks */}
    <ellipse cx="45" cy="63" rx="4.5" ry="2.6" fill="#FAD2C8" />
    <ellipse cx="91" cy="63" rx="4.5" ry="2.6" fill="#FAD2C8" />
    {/* Cute w mouth + pink nose */}
    <ellipse cx="68" cy="61" rx="3" ry="2.2" fill="#E87A5D" />
    <path
      d="M62 65.5C64 68 67 67.5 68 64.5C69 67.5 72 68 74 65.5"
      stroke="#2C221E"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    {/* Little paws resting on ledge */}
    <rect x="40" y="75" width="16" height="11" rx="5.5" fill="#FFFDFB" stroke="#2C221E" strokeWidth="2.6" />
    <rect x="80" y="75" width="16" height="11" rx="5.5" fill="#FFFDFB" stroke="#2C221E" strokeWidth="2.6" />
    {/* Whiskers */}
    <path d="M24 58L35 60M23 64L35 64" stroke="#7A6860" strokeWidth="2" strokeLinecap="round" />
    <path d="M112 58L101 60M113 64L101 64" stroke="#7A6860" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const SleepingLibraryCat: React.FC = () => (
  <svg
    width="132"
    height="86"
    viewBox="0 0 132 86"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <ellipse cx="66" cy="74" rx="48" ry="7" fill="#F2E6D8" />
    {/* Loaf body */}
    <path
      d="M28 64C28 45 44 34 67 34C91 34 104 47 104 64C104 69 99 72 92 72H40C33 72 28 69 28 64Z"
      fill="#FDE8E1"
      stroke="#2C221E"
      strokeWidth="2.8"
    />
    {/* Ears */}
    <path
      d="M36 44L39 27L52 36"
      fill="#FDE8E1"
      stroke="#2C221E"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <path
      d="M58 35L68 25L73 35"
      fill="#E87A5D"
      stroke="#2C221E"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    {/* Closed peaceful eyes */}
    <path d="M43 52C45 54.5 48.5 54.5 50.5 52" stroke="#2C221E" strokeWidth="2.3" strokeLinecap="round" />
    <path d="M58 52C60 54.5 63.5 54.5 65.5 52" stroke="#2C221E" strokeWidth="2.3" strokeLinecap="round" />
    <ellipse cx="54.2" cy="56" rx="2.2" ry="1.6" fill="#E87A5D" />
    {/* Curled tail */}
    <path
      d="M98 66C109 66 113 58 108 53C104 49 98 53 99 58"
      stroke="#2C221E"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    {/* Little zzz */}
    <text x="84" y="26" fill="#E87A5D" fontSize="13" fontWeight="700" fontFamily="system-ui, sans-serif">
      z
    </text>
    <text x="94" y="18" fill="#E87A5D" fontSize="16" fontWeight="700" fontFamily="system-ui, sans-serif">
      Z
    </text>
  </svg>
);
