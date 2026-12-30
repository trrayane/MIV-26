/** Small pen drawings, one per module. */
const K = 'rgb(var(--color-ink))';
const S = 'rgb(var(--color-surface))';
const A = 'rgb(var(--color-accent))';
const L = 'rgb(var(--color-accent-soft))';

const DRAWINGS = {
  RP: (
    <>
      <path d="M64 17Q48 28 35 38M68 17Q82 27 94 37M31 46Q24 56 17 66M36 46Q43 56 50 66M95 46Q90 57 82 66M100 46Q106 56 114 66" />
      <circle cx="66" cy="11" r="8" fill={S} />
      <circle cx="33" cy="42" r="7.5" fill={S} />
      <circle cx="97" cy="42" r="7.5" fill={A} />
      <circle cx="15" cy="72" r="7" fill={S} />
      <circle cx="51" cy="72" r="7" fill={S} />
      <circle cx="80" cy="72" r="7" fill={A} />
      <circle cx="116" cy="72" r="7" fill={S} />
    </>
  ),
  ALGC: (
    <>
      <path d="M14 6Q13 40 14 76Q60 77 124 75M118 70L125 75L119 80M9 12L14 5L19 12" />
      <path d="M16 74Q68 70 84 10" stroke={A} strokeWidth="3.4" />
      <path d="M16 74Q70 62 120 34" />
      <path d="M16 74Q30 57 118 55" strokeDasharray="4 6" />
    </>
  ),
  ABD: (
    <>
      <path d="M36 16Q36 6 66 6Q96 6 96 16Q96 26 66 26Q36 26 36 16V66Q37 77 66 77Q96 77 96 66V16" fill={S} />
      <path d="M36 33Q38 43 66 43Q95 43 96 33V50Q95 60 66 60Q37 60 36 50Z" fill={A} />
    </>
  ),
  SE: (
    <>
      <path d="M16 10Q66 7 116 10Q118 42 116 74Q66 77 16 74Q14 42 16 10Z" fill={S} />
      <path d="M16 23Q66 21 116 23M25 16V16.2M34 16V16.2" />
      <path d="M28 37L39 45L28 53M46 54H64" stroke={A} strokeWidth="3.4" />
    </>
  ),
  CM: (
    <>
      <path d="M10 42H122" strokeDasharray="3 6" />
      <path d="M10 42Q17 12 24 42T38 42Q46 -10 55 42T72 42Q80 16 87 42T101 42Q107 26 112 42T122 42" stroke={A} strokeWidth="3.4" />
    </>
  ),
  TAI: (
    <>
      <path d="M30 6h17v17h-17z" fill={S} strokeWidth="1.6" />
      <path d="M48 6h17v17h-17z" fill={S} strokeWidth="1.6" />
      <path d="M66 6h17v17h-17z" fill={L} strokeWidth="1.6" />
      <path d="M84 6h17v17h-17z" fill={A} strokeWidth="1.6" />
      <path d="M30 24h17v17h-17z" fill={S} strokeWidth="1.6" />
      <path d="M48 24h17v17h-17z" fill={L} strokeWidth="1.6" />
      <path d="M66 24h17v17h-17z" fill={A} strokeWidth="1.6" />
      <path d="M84 24h17v17h-17z" fill={K} strokeWidth="1.6" />
      <path d="M30 42h17v17h-17z" fill={L} strokeWidth="1.6" />
      <path d="M48 42h17v17h-17z" fill={A} strokeWidth="1.6" />
      <path d="M66 42h17v17h-17z" fill={K} strokeWidth="1.6" />
      <path d="M84 42h17v17h-17z" fill={A} strokeWidth="1.6" />
      <path d="M30 60h17v17h-17z" fill={A} strokeWidth="1.6" />
      <path d="M48 60h17v17h-17z" fill={K} strokeWidth="1.6" />
      <path d="M66 60h17v17h-17z" fill={A} strokeWidth="1.6" />
      <path d="M84 60h17v17h-17z" fill={L} strokeWidth="1.6" />
    </>
  ),
  ANG1: (
    <>
      <path d="M22 10Q66 5 110 10Q117 32 110 55Q84 60 58 57Q48 70 36 74Q42 64 41 57Q30 57 22 55Q15 32 22 10Z" fill={S} />
      <path d="M42 24V43M42 34H54M54 24V43M65 32V43M65 25V25.5" stroke={A} strokeWidth="3.4" />
    </>
  ),
  FD: (
    <>
      <path d="M12 70Q40 58 62 66T122 62M20 78Q60 72 112 76" />
      <path d="M58 44L76 30L90 42L78 60L62 58Z" fill={A} />
      <path d="M58 44L74 45L90 42M74 45L76 30M74 45L78 60" />
      <path d="M24 50L46 18M18 24Q34 6 58 20" />
    </>
  ),
  AD: (
    <>
      <path d="M14 6V76H124" />
      <path d="M20 66L118 16" stroke={A} strokeWidth="3.4" />
      <path d="M30 56V56.2M40 64V64.2M46 46V46.2M58 54V54.2M66 36V36.2M76 46V46.2M88 24V24.2M96 36V36.2M108 14V14.2" strokeWidth="6" />
    </>
  ),
  VA: (
    <>
      <path d="M10 42Q38 10 66 10Q94 10 122 42Q94 74 66 74Q38 74 10 42Z" fill={S} />
      <circle cx="66" cy="42" r="19" fill={A} />
      <circle cx="66" cy="42" r="8" fill={K} />
      <path d="M20 10H10V20M112 10H122V20M20 74H10V64M112 74H122V64" />
    </>
  ),
  RES: (
    <>
      <path d="M66 40L24 16M66 40L108 16M66 40L24 68M66 40L108 68" />
      <path d="M12 8H36V24H12ZM96 8H120V24H96ZM12 60H36V76H12ZM96 60H120V76H96Z" fill={S} />
      <circle cx="66" cy="41" r="13" fill={A} />
    </>
  ),
  CGOC: (
    <>
      <path d="M10 12H48V72H10ZM18 26H38M18 38H32M18 50H40" fill={S} />
      <path d="M56 42H76M69 35L77 42L69 49" stroke={A} strokeWidth="3.4" />
      <path d="M84 12H122V72H84Z" fill={A} />
      <path d="M93 30L93 54M101 30H109V54H101ZM116 30V54" stroke={S} />
    </>
  ),
  CJRV: (
    <>
      <path d="M34 24Q66 18 98 24Q116 28 121 58Q122 76 108 72Q98 66 92 56H40Q34 66 24 72Q10 76 11 58Q16 28 34 24Z" fill={S} />
      <path d="M40 32V48M32 40H48" stroke={A} strokeWidth="3.4" />
      <circle cx="86" cy="44" r="4.5" fill={A} />
      <circle cx="98" cy="35" r="4.5" fill={A} />
    </>
  ),
  AA: (
    <>
      <path d="M22 24L66 12M22 24L66 42M22 24L66 72M22 60L66 12M22 60L66 42M22 60L66 72M66 12L110 42M66 42L110 42M66 72L110 42" strokeWidth="1.5" />
      <circle cx="22" cy="24" r="8" fill={S} />
      <circle cx="22" cy="60" r="8" fill={S} />
      <circle cx="66" cy="12" r="8" fill={A} />
      <circle cx="66" cy="42" r="8" fill={A} />
      <circle cx="66" cy="72" r="8" fill={A} />
      <circle cx="110" cy="42" r="8" fill={S} />
    </>
  ),
  RC: (
    <>
      <circle cx="46" cy="42" r="30" fill={S} />
      <circle cx="86" cy="42" r="30" />
      <path d="M66 20Q78 42 66 64Q54 42 66 20Z" fill={A} />
    </>
  ),
  TJ: (
    <>
      <path d="M36 8H100V74H36ZM68 8V74M36 41H100" fill={S} />
      <path d="M44 17L59 32M59 17L44 32" stroke={A} strokeWidth="3.4" />
      <circle cx="84" cy="25" r="8" />
      <circle cx="52" cy="57" r="8" />
      <path d="M77 50L92 65M92 50L77 65" stroke={A} strokeWidth="3.4" />
    </>
  ),
  SIM: (
    <>
      <path d="M66 6L104 24V60L66 78L28 60V24Z" fill={S} />
      <path d="M66 42L104 24V60L66 78Z" fill={A} />
      <path d="M28 24L66 42" />
    </>
  ),
  VD: (
    <>
      <path d="M14 6V76H124" />
      <path d="M26 74V50H42V74M54 74V32H70V74" fill={S} />
      <path d="M82 74V14H98V74Z" fill={A} />
    </>
  ),
  GPR: (
    <>
      <path d="M12 8V78" />
      <path d="M20 12H62V26H20ZM78 54H120V68H78Z" fill={S} />
      <path d="M46 33H94V47H46Z" fill={A} />
    </>
  ),
  PR: (
    <>
      <path d="M12 14H46V50H12ZM86 34H120V70H86Z" fill={S} />
      <path d="M54 24H100M92 17L101 24L92 31M78 60H32M40 53L31 60L40 67" stroke={A} strokeWidth="3.4" />
    </>
  ),
  SEM: (
    <>
      <path d="M44 6Q66 4 88 6Q91 42 88 78Q66 80 44 78Q41 42 44 6Z" fill={S} />
      <path d="M60 70H72" />
      <path d="M53 18H63V28H53ZM69 18H79V28H69ZM53 36H63V46H53ZM69 36H79V46H69Z" fill={A} />
    </>
  ),
  AC: (
    <>
      <path d="M30 70Q20 66 22 54Q28 42 38 48Q48 56 38 66Q34 71 30 70Z" fill={A} />
      <path d="M44 48L104 8Q112 6 108 14L54 60" fill={S} />
      <path d="M62 74Q84 64 120 72" stroke={A} strokeWidth="3.4" />
    </>
  ),
  PFE: (
    <>
      <path d="M66 14L120 34L66 54L12 34Z" fill={S} />
      <path d="M36 44V62Q66 78 96 62V44" fill={A} />
      <path d="M66 54L120 34V60" />
    </>
  ),
};
DRAWINGS.ANG2 = DRAWINGS.ANG1;

/** A page of notes, for modules without a drawing of their own. */
const NOTES = (
  <>
    <path d="M36 8H84L98 22V76H36Z" fill={S} />
    <path d="M84 8V22H98" />
    <path d="M48 34H86M48 46H86M48 58H72" stroke={A} />
  </>
);

export default function Doodle({ code, className = '' }) {
  return (
    <svg
      viewBox="0 0 132 84"
      className={`h-[84px] w-[132px] shrink-0 ${className}`}
      fill="none"
      stroke={K}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {DRAWINGS[code] ?? NOTES}
    </svg>
  );
}

/** Marker stroke under a page title. */
export function Underlined({ children }) {
  return (
    <span className="relative inline-block pb-4">
      {children}
      <svg viewBox="0 0 330 14" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-3 w-full" fill="none" stroke={A} aria-hidden="true">
        <path d="M3 8Q99 5 180 8T327 7" strokeWidth="5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  );
}
