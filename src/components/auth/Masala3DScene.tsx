import styles from './Masala3DScene.module.css';

export type MascotMood = 'idle' | 'looking' | 'privacy' | 'success' | 'error';

interface Masala3DSceneProps {
  pointerX: number; // normalized -1 to 1
  pointerY: number; // normalized -1 to 1
  mood: MascotMood;
  lines: string[];
}

export function Masala3DScene({ pointerX, pointerY, mood, lines }: Masala3DSceneProps) {
  const isPrivacy = mood === 'privacy';
  const isLookingAtForm = mood === 'looking';

  // Eye pupil & head target offsets (looks attentively toward the form when focused on email/name)
  const targetX = isLookingAtForm ? 0.85 : pointerX;
  const targetY = isLookingAtForm ? 0.15 : pointerY;

  const headShiftX = targetX * 8;
  const headShiftY = targetY * 5;
  const headTiltDeg = targetX * 6;
  const eyeShiftX = targetX * 5.2;
  const eyeShiftY = targetY * 3.6;

  // Parallax shifts for sky clouds, hill & floating spices
  const cloudShiftX = pointerX * -14;
  const cloudShiftY = pointerY * -8;
  const hillShiftX = pointerX * 6;
  const spiceShiftX = pointerX * 16;
  const spiceShiftY = pointerY * 12;

  return (
    <div
      className={styles.sceneRoot}
      data-mood={mood}
      aria-label="Interactive 3D SSS Masala mascot scene"
    >
      {/* Layered sky backdrop */}
      <div className={styles.skyBackdrop} aria-hidden="true" />

      {/* Drifting sunlit cumulus clouds */}
      <div
        className={styles.cloudsLayer}
        style={{ transform: `translate3d(${cloudShiftX}px, ${cloudShiftY}px, 0)` }}
        aria-hidden="true"
      >
        <div className={`${styles.cloud} ${styles.cloudTopRight}`} />
        <div className={`${styles.cloud} ${styles.cloudTopLeft}`} />
        <div className={`${styles.cloud} ${styles.cloudMid}`} />
      </div>

      {/* Floating 3D spices & herbs with deeper parallax */}
      <div
        className={styles.floatingSpices}
        style={{ transform: `translate3d(${spiceShiftX}px, ${spiceShiftY}px, 0)` }}
        aria-hidden="true"
      >
        <span className={`${styles.spiceOrb} ${styles.chilliOrb}`} />
        <span className={`${styles.spiceOrb} ${styles.turmericOrb}`} />
        <span className={`${styles.spiceOrb} ${styles.leafOrb}`} />
      </div>

      {/* Grassy herb hill foreground matching the pin's atmospheric composition */}
      <div
        className={styles.hillStage}
        style={{ transform: `translate3d(${hillShiftX}px, 0, 0)` }}
        aria-hidden="true"
      >
        <div className={styles.hillBack} />
        <div className={styles.hillFront} />
      </div>

      {/* Interactive 3D-shaded cute SSS Masala Spice Mascot */}
      <div
        className={`${styles.mascotWrap} ${
          mood === 'error'
            ? styles.mascotShake
            : mood === 'success'
              ? styles.mascotCheer
              : ''
        }`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 320 330"
          className={styles.mascotSvg}
          role="presentation"
        >
          <defs>
            {/* Plush volumetric fur/body 3D gradients */}
            <radialGradient id="furBodyGrad" cx="42%" cy="32%" r="65%">
              <stop offset="0%" stopColor="#fffdf9" />
              <stop offset="55%" stopColor="#f7efe3" />
              <stop offset="88%" stopColor="#e5d5bf" />
              <stop offset="100%" stopColor="#cbb598" />
            </radialGradient>

            {/* Warm terracotta-crimson spice face & cheeks tint */}
            <radialGradient id="faceGrad" cx="45%" cy="35%" r="68%">
              <stop offset="0%" stopColor="#ffe4cc" />
              <stop offset="65%" stopColor="#f6c79f" />
              <stop offset="100%" stopColor="#de9e6e" />
            </radialGradient>

            {/* Gold chef crown/cap gradient */}
            <linearGradient id="crownGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#eab308" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>

            {/* Velvet crimson apron scarf gradient */}
            <linearGradient id="scarfGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#c83728" />
              <stop offset="100%" stopColor="#7f1d1d" />
            </linearGradient>

            {/* Ground ambient contact shadow */}
            <radialGradient id="groundShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(16, 28, 12, 0.45)" />
              <stop offset="100%" stopColor="rgba(16, 28, 12, 0)" />
            </radialGradient>

            <filter id="soft3dShadow" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#1c140e" floodOpacity="0.22" />
            </filter>
          </defs>

          {/* Ground shadow */}
          <ellipse cx="160" cy="296" rx="92" ry="18" fill="url(#groundShadow)" />

          {/* Legs & feet */}
          <g filter="url(#soft3dShadow)">
            <ellipse cx="122" cy="274" rx="26" ry="20" fill="url(#faceGrad)" />
            <ellipse cx="198" cy="274" rx="26" ry="20" fill="url(#faceGrad)" />
            {/* Cute fluffy ankles */}
            <ellipse cx="124" cy="256" rx="25" ry="16" fill="url(#furBodyGrad)" />
            <ellipse cx="196" cy="256" rx="25" ry="16" fill="url(#furBodyGrad)" />
          </g>

          {/* Plush volumetric body */}
          <g filter="url(#soft3dShadow)">
            <path
              d="M72 194 C72 128, 248 128, 248 194 C252 246, 218 268, 160 268 C102 268, 68 246, 72 194 Z"
              fill="url(#furBodyGrad)"
            />
            {/* Belly warm spice glow */}
            <ellipse cx="160" cy="218" rx="52" ry="38" fill="#fffaf3" opacity="0.65" />
            {/* Crimson culinary ribbon / pocket badge */}
            <path
              d="M110 176 Q160 198 210 176 Q204 196 160 206 Q116 196 110 176 Z"
              fill="url(#scarfGrad)"
            />
            <circle cx="160" cy="193" r="9" fill="url(#crownGrad)" />
          </g>

          {/* Right Arm (gentle idle sway, or lifts up when covering eyes for Password!) */}
          <g
            className={isPrivacy ? styles.armRightPrivacy : styles.armRightIdle}
            filter="url(#soft3dShadow)"
          >
            <path
              d="M84 184 C52 194, 46 232, 68 240 C86 246, 98 218, 96 196 Z"
              fill="url(#furBodyGrad)"
            />
            <circle cx="68" cy="232" r="16" fill="url(#faceGrad)" />
          </g>

          {/* Left Arm (friendly waving motion, or lifts up to cover left eye in Privacy mode!) */}
          <g
            className={isPrivacy ? styles.armLeftPrivacy : styles.armLeftWave}
            filter="url(#soft3dShadow)"
          >
            <path
              d="M236 184 C264 166, 282 140, 266 124 C252 112, 232 144, 224 168 Z"
              fill="url(#furBodyGrad)"
            />
            <circle cx="266" cy="126" r="17" fill="url(#faceGrad)" />
          </g>

          {/* Head & Face tracking pointer + tilt */}
          <g
            className={styles.headGroup}
            style={{
              transform: `translate(${headShiftX.toFixed(1)}px, ${headShiftY.toFixed(1)}px) rotate(${headTiltDeg.toFixed(1)}deg)`,
            }}
            filter="url(#soft3dShadow)"
          >
            {/* Cute fluffy ears */}
            <circle cx="88" cy="112" r="21" fill="url(#faceGrad)" />
            <circle cx="88" cy="112" r="11" fill="#d9895b" opacity="0.5" />
            <circle cx="232" cy="112" r="21" fill="url(#faceGrad)" />
            <circle cx="232" cy="112" r="11" fill="#d9895b" opacity="0.5" />

            {/* Outer fluffy head tuft */}
            <path
              d="M90 120 C84 74, 118 42, 160 44 C202 42, 236 74, 230 120 C236 160, 206 182, 160 182 C114 182, 84 160, 90 120 Z"
              fill="url(#furBodyGrad)"
            />

            {/* Tiny SSS Royal Spice Crown on top */}
            <path
              d="M138 50 L144 28 L155 40 L160 22 L165 40 L176 28 L182 50 Z"
              fill="url(#crownGrad)"
              stroke="#fffdf9"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Inner smooth 3D face plate */}
            <rect
              x="104"
              y="76"
              width="112"
              height="88"
              rx="42"
              fill="url(#faceGrad)"
            />

            {/* Soft rosy cheeks */}
            <ellipse cx="122" cy="133" rx="11" ry="6" fill="#e05a47" opacity="0.28" />
            <ellipse cx="198" cy="133" rx="11" ry="6" fill="#e05a47" opacity="0.28" />

            {/* Expressive Eyebrows */}
            <path
              d={isPrivacy ? 'M118 96 Q130 92 142 98' : 'M118 92 Q130 85 142 91'}
              fill="none"
              stroke="#5c3621"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d={isPrivacy ? 'M178 98 Q190 92 202 96' : 'M178 91 Q190 85 202 92'}
              fill="none"
              stroke="#5c3621"
              strokeWidth="4"
              strokeLinecap="round"
            />

            {/* Large glossy 3D Yeti-inspired eyes with live cursor-tracking pupils & blink */}
            <g className={styles.eyesWrap}>
              {/* Left eye socket */}
              <ellipse cx="132" cy="116" rx="14.5" ry="16" fill="#181210" />
              {/* Right eye socket */}
              <ellipse cx="188" cy="116" rx="14.5" ry="16" fill="#181210" />

              {/* Moving pupils & dual glossy catchlights */}
              <g
                style={{
                  transform: `translate(${eyeShiftX.toFixed(1)}px, ${eyeShiftY.toFixed(1)}px)`,
                  transition: 'transform 90ms ease-out',
                }}
              >
                <circle cx="132" cy="116" r="6.5" fill="#2d1f18" />
                <circle cx="128" cy="111" r="4.2" fill="#ffffff" />
                <circle cx="136" cy="121" r="1.8" fill="#ffffff" opacity="0.8" />

                <circle cx="188" cy="116" r="6.5" fill="#2d1f18" />
                <circle cx="184" cy="111" r="4.2" fill="#ffffff" />
                <circle cx="192" cy="121" r="1.8" fill="#ffffff" opacity="0.8" />
              </g>
            </g>

            {/* Cute friendly smile */}
            <path
              d={
                mood === 'error'
                  ? 'M146 146 Q160 139 174 146'
                  : 'M144 142 Q160 153 176 142'
              }
              fill="none"
              stroke="#5c3621"
              strokeWidth="3.8"
              strokeLinecap="round"
            />

            {/* Shy Privacy Paws (slide smoothly up to cover eyes when typing Password) */}
            <g className={`${styles.privacyPaws} ${isPrivacy ? styles.privacyPawsActive : ''}`}>
              <ellipse cx="130" cy="116" rx="22" ry="17" fill="url(#furBodyGrad)" stroke="#d8c3a5" strokeWidth="1.5" />
              <ellipse cx="190" cy="116" rx="22" ry="17" fill="url(#furBodyGrad)" stroke="#d8c3a5" strokeWidth="1.5" />
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom scrim + bold condensed white headline matching Pinterest pin */}
      <div className={styles.bottomScrim} aria-hidden="true" />
      <div className={styles.caption}>
        {lines.map((line) => (
          <span key={line} className={styles.headline}>
            {line}
          </span>
        ))}
      </div>
    </div>
  );
}
