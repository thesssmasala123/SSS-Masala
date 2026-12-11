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

  const headShiftX = targetX * 7.5;
  const headShiftY = targetY * 4.5;
  const headTiltDeg = targetX * 5.5;
  const eyeShiftX = targetX * 5.2;
  const eyeShiftY = targetY * 3.6;

  // Multi-layer 3D parallax shifts
  const cloudShiftX = pointerX * -12;
  const cloudShiftY = pointerY * -7;
  const tableShiftX = pointerX * 5;
  const spiceShiftX = pointerX * 16;
  const spiceShiftY = pointerY * 12;

  return (
    <div
      className={styles.sceneRoot}
      data-mood={mood}
      aria-label="Interactive 3D SSS Masala mascot scene"
    >
      {/* Warm golden-hour sunlit kitchen backdrop */}
      <div className={styles.skyBackdrop} aria-hidden="true" />

      {/* Soft sunlit ambiance highlights */}
      <div
        className={styles.cloudsLayer}
        style={{ transform: `translate3d(${cloudShiftX}px, ${cloudShiftY}px, 0)` }}
        aria-hidden="true"
      >
        <div className={`${styles.cloud} ${styles.cloudTopRight}`} />
        <div className={`${styles.cloud} ${styles.cloudTopLeft}`} />
      </div>

      {/* Floating 3D spices (chilli, turmeric & curry leaves) with deeper parallax */}
      <div
        className={styles.floatingSpices}
        style={{ transform: `translate3d(${spiceShiftX}px, ${spiceShiftY}px, 0)` }}
        aria-hidden="true"
      >
        <span className={`${styles.spiceOrb} ${styles.chilliOrb}`} />
        <span className={`${styles.spiceOrb} ${styles.turmericOrb}`} />
        <span className={`${styles.spiceOrb} ${styles.leafOrb}`} />
        <span className={`${styles.spiceOrb} ${styles.leafOrbRight}`} />
      </div>

      {/* Warm wooden spice-shop countertop foreground */}
      <div
        className={styles.tableStage}
        style={{ transform: `translate3d(${tableShiftX}px, 0, 0)` }}
        aria-hidden="true"
      >
        <div className={styles.tableEdgeGlow} />
        <div className={styles.tableSurface} />
      </div>

      {/* Interactive 3D Heritage Masala Spice Jar Mascot & Surrounding Bowls */}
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
        <svg viewBox="0 0 360 330" className={styles.mascotSvg} role="presentation">
          <defs>
            {/* 3D Ceramic cream-ivory spice jar body gradient */}
            <radialGradient id="jarBodyGrad" cx="38%" cy="32%" r="70%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="48%" stopColor="#faf1e4" />
              <stop offset="84%" stopColor="#e6d2b8" />
              <stop offset="100%" stopColor="#c7a983" />
            </radialGradient>

            {/* Warm golden terracotta face band */}
            <linearGradient id="facePlateGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#fff4e4" />
              <stop offset="100%" stopColor="#f2d7b6" />
            </linearGradient>

            {/* Polished brass / gold crowned lid gradient */}
            <linearGradient id="brassGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#fde68a" />
              <stop offset="45%" stopColor="#df9017" />
              <stop offset="100%" stopColor="#92400e" />
            </linearGradient>

            {/* Brass spice bowl (katori) gradient */}
            <linearGradient id="brassBowlGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#9a5c14" />
              <stop offset="32%" stopColor="#f3c65f" />
              <stop offset="68%" stopColor="#d98a18" />
              <stop offset="100%" stopColor="#784209" />
            </linearGradient>

            {/* Crimson Guntur chilli powder & ribbon gradient */}
            <radialGradient id="chilliPowderGrad" cx="45%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#ef4444" />
              <stop offset="55%" stopColor="#b22e22" />
              <stop offset="100%" stopColor="#6b150e" />
            </radialGradient>

            {/* Golden turmeric & podi powder gradient */}
            <radialGradient id="turmericPowderGrad" cx="45%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#fde047" />
              <stop offset="55%" stopColor="#df9017" />
              <stop offset="100%" stopColor="#92400e" />
            </radialGradient>

            {/* Wooden masala spoon gradient */}
            <linearGradient id="woodSpoonGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#d49b63" />
              <stop offset="100%" stopColor="#7c471e" />
            </linearGradient>

            {/* Pickle glass jar gradient */}
            <linearGradient id="pickleGlassGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="rgba(255,255,255,0.5)" />
              <stop offset="25%" stopColor="rgba(178,46,34,0.88)" />
              <stop offset="75%" stopColor="rgba(125,29,21,0.92)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.45)" />
            </linearGradient>

            <radialGradient id="tableContactShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="rgba(20, 10, 4, 0.52)" />
              <stop offset="100%" stopColor="rgba(20, 10, 4, 0)" />
            </radialGradient>

            <filter id="softMasalaShadow" x="-15%" y="-15%" width="130%" height="135%">
              <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#1e120d" floodOpacity="0.26" />
            </filter>
          </defs>

          {/* Left Prop: Brass Spice Bowl filled with vibrant Red Chilli Powder */}
          <g filter="url(#softMasalaShadow)">
            <ellipse cx="64" cy="278" rx="44" ry="9" fill="url(#tableContactShadow)" />
            {/* Chilli powder heap */}
            <path
              d="M28 242 Q64 205 100 242 Z"
              fill="url(#chilliPowderGrad)"
            />
            {/* Red whole dried chilli resting on top */}
            <path
              d="M44 225 Q62 214 78 225 Q66 232 44 225 Z"
              fill="#b91c1c"
            />
            <path d="M77 224 Q83 220 85 217" stroke="#235d3a" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            {/* Brass bowl rim & cup */}
            <path
              d="M22 242 Q64 252 106 242 L96 272 Q64 282 32 272 Z"
              fill="url(#brassBowlGrad)"
            />
            <ellipse cx="64" cy="242" rx="42" ry="7.5" fill="none" stroke="#fde68a" strokeWidth="1.6" opacity="0.85" />
          </g>

          {/* Right Prop: Brass Bowl of Golden Turmeric / Podi + Mini Glass Pickle Jar */}
          <g filter="url(#softMasalaShadow)">
            {/* Mini Mango Pickle Glass Jar behind */}
            <ellipse cx="308" cy="264" rx="28" ry="7" fill="url(#tableContactShadow)" />
            <rect x="285" y="198" width="46" height="64" rx="10" fill="url(#pickleGlassGrad)" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
            {/* Pickle oil & spice chunks inside */}
            <rect x="289" y="212" width="38" height="44" rx="6" fill="#8f2218" opacity="0.72" />
            <circle cx="301" cy="228" r="5" fill="#df9017" opacity="0.75" />
            <circle cx="314" cy="240" r="6" fill="#6b150e" opacity="0.85" />
            {/* Glass glint */}
            <rect x="291" y="205" width="5" height="48" rx="2.5" fill="#ffffff" opacity="0.35" />
            {/* Pickle jar gold cap */}
            <rect x="288" y="188" width="40" height="12" rx="4" fill="url(#brassGoldGrad)" />

            {/* Front Brass Bowl of Turmeric / Roasted Podi */}
            <ellipse cx="276" cy="282" rx="38" ry="8" fill="url(#tableContactShadow)" />
            <path d="M244 252 Q276 220 308 252 Z" fill="url(#turmericPowderGrad)" />
            <path
              d="M238 252 Q276 261 314 252 L305 278 Q276 286 247 278 Z"
              fill="url(#brassBowlGrad)"
            />
            <ellipse cx="276" cy="252" rx="38" ry="6.5" fill="none" stroke="#fde68a" strokeWidth="1.5" opacity="0.85" />
          </g>

          {/* Ground Contact Shadow under Main 3D Masala Jar Mascot */}
          <ellipse cx="180" cy="286" rx="86" ry="15" fill="url(#tableContactShadow)" />

          {/* Main Cute 3D Masala Jar Mascot */}
          <g filter="url(#softMasalaShadow)">
            {/* Little cute terracotta feet */}
            <ellipse cx="146" cy="272" rx="22" ry="15" fill="url(#brassGoldGrad)" />
            <ellipse cx="214" cy="272" rx="22" ry="15" fill="url(#brassGoldGrad)" />

            {/* Rounded Ceramic Spice Jar Body */}
            <path
              d="M104 156 C98 118, 262 118, 256 156 L264 218 C268 256, 232 272, 180 272 C128 272, 92 256, 96 218 Z"
              fill="url(#jarBodyGrad)"
            />
            {/* Glossy 3D porcelain highlight curve on left */}
            <path
              d="M112 162 Q104 205 114 242"
              stroke="#ffffff"
              strokeWidth="7"
              strokeLinecap="round"
              fill="none"
              opacity="0.58"
            />

            {/* Crimson Masala Label Sash & Gold Medallion on Belly */}
            <path
              d="M99 196 Q180 218 261 196 L259 234 Q180 256 101 234 Z"
              fill="url(#chilliPowderGrad)"
            />
            <circle cx="180" cy="224" r="17" fill="url(#brassGoldGrad)" stroke="#fffdf9" strokeWidth="2" />
            <text
              x="180"
              y="229"
              textAnchor="middle"
              fill="#1e120d"
              fontSize="11"
              fontWeight="800"
              letterSpacing="0.5"
            >
              SSS
            </text>
          </g>

          {/* Right Arm (gentle idle sway or lifts to cover eye in Privacy mode) */}
          <g
            className={isPrivacy ? styles.armRightPrivacy : styles.armRightIdle}
            filter="url(#softMasalaShadow)"
          >
            <path
              d="M106 184 C74 192, 68 228, 90 236 C106 240, 114 212, 112 194 Z"
              fill="url(#jarBodyGrad)"
            />
            <circle cx="88" cy="228" r="14" fill="url(#brassGoldGrad)" />
          </g>

          {/* Left Waving Arm holding a Wooden Spice Scoop / Ladle! */}
          <g
            className={isPrivacy ? styles.armLeftPrivacy : styles.armLeftWave}
            filter="url(#softMasalaShadow)"
          >
            {/* Wooden spice scoop behind paw */}
            <g transform="translate(274, 92) rotate(22)">
              <rect x="-3" y="18" width="6" height="44" rx="3" fill="url(#woodSpoonGrad)" />
              <ellipse cx="0" cy="14" rx="11" ry="15" fill="url(#woodSpoonGrad)" />
              <ellipse cx="0" cy="14" rx="7" ry="10" fill="url(#chilliPowderGrad)" />
            </g>
            <path
              d="M254 184 C282 164, 296 138, 280 122 C266 110, 246 142, 240 168 Z"
              fill="url(#jarBodyGrad)"
            />
            <circle cx="280" cy="126" r="14" fill="url(#brassGoldGrad)" />
          </g>

          {/* Interactive Head / Lid & Face Group tracking cursor + tilt */}
          <g
            className={styles.headGroup}
            style={{
              transform: `translate(${headShiftX.toFixed(1)}px, ${headShiftY.toFixed(1)}px) rotate(${headTiltDeg.toFixed(1)}deg)`,
            }}
            filter="url(#softMasalaShadow)"
          >
            {/* Warm Face Band framing glossy interactive eyes */}
            <rect
              x="118"
              y="96"
              width="124"
              height="86"
              rx="38"
              fill="url(#facePlateGrad)"
              stroke="#e5cdb0"
              strokeWidth="2"
            />

            {/* Ornate Golden Brass Spice Lid with Crown Knob on Top */}
            <path
              d="M110 98 C110 66, 250 66, 250 98 L254 106 Q180 116 106 106 Z"
              fill="url(#brassGoldGrad)"
            />
            <ellipse cx="180" cy="103" rx="72" ry="7" fill="#f5c962" opacity="0.55" />
            {/* SSS Crown Handle Finial */}
            <path
              d="M158 72 L164 48 L175 61 L180 42 L185 61 L196 48 L202 72 Z"
              fill="url(#brassGoldGrad)"
              stroke="#fffdf9"
              strokeWidth="2"
              strokeLinejoin="round"
            />

            {/* Gentle aromatic steam wisps above lid */}
            <path
              d="M142 52 Q134 38 144 26"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
              opacity="0.55"
              className={styles.steamLeft}
            />
            <path
              d="M218 52 Q226 38 216 26"
              stroke="#ffffff"
              strokeWidth="2.5"
              strokeLinecap="round"
              fill="none"
              opacity="0.55"
              className={styles.steamRight}
            />

            {/* Soft spice blush cheeks */}
            <ellipse cx="136" cy="153" rx="11" ry="6" fill="#b22e22" opacity="0.22" />
            <ellipse cx="224" cy="153" rx="11" ry="6" fill="#b22e22" opacity="0.22" />

            {/* Expressive Eyebrows */}
            <path
              d={isPrivacy ? 'M135 122 Q147 118 159 124' : 'M135 119 Q147 112 159 118'}
              fill="none"
              stroke="#4a2815"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              d={isPrivacy ? 'M201 124 Q213 118 225 122' : 'M201 118 Q213 112 225 119'}
              fill="none"
              stroke="#4a2815"
              strokeWidth="3.8"
              strokeLinecap="round"
            />

            {/* Large glossy 3D eyes with live cursor-tracking pupils & blink */}
            <g className={styles.eyesWrap}>
              <ellipse cx="149" cy="138" rx="14" ry="15.5" fill="#18100d" />
              <ellipse cx="211" cy="138" rx="14" ry="15.5" fill="#18100d" />

              <g
                style={{
                  transform: `translate(${eyeShiftX.toFixed(1)}px, ${eyeShiftY.toFixed(1)}px)`,
                  transition: 'transform 90ms ease-out',
                }}
              >
                <circle cx="149" cy="138" r="6" fill="#3a2318" />
                <circle cx="145" cy="133" r="4.2" fill="#ffffff" />
                <circle cx="153" cy="143" r="1.8" fill="#ffffff" opacity="0.8" />

                <circle cx="211" cy="138" r="6" fill="#3a2318" />
                <circle cx="207" cy="133" r="4.2" fill="#ffffff" />
                <circle cx="215" cy="143" r="1.8" fill="#ffffff" opacity="0.8" />
              </g>
            </g>

            {/* Warm friendly smile */}
            <path
              d={
                mood === 'error'
                  ? 'M165 166 Q180 159 195 166'
                  : 'M163 161 Q180 173 197 161'
              }
              fill="none"
              stroke="#4a2815"
              strokeWidth="3.8"
              strokeLinecap="round"
            />

            {/* Shy Privacy Paws (slide smoothly up to cover eyes when typing Password) */}
            <g className={`${styles.privacyPaws} ${isPrivacy ? styles.privacyPawsActive : ''}`}>
              <ellipse cx="148" cy="138" rx="22" ry="17" fill="url(#brassGoldGrad)" stroke="#fffdf9" strokeWidth="1.5" />
              <ellipse cx="212" cy="138" rx="22" ry="17" fill="url(#brassGoldGrad)" stroke="#fffdf9" strokeWidth="1.5" />
            </g>
          </g>
        </svg>
      </div>

      {/* Bottom warm espresso scrim + bold Fraunces headline */}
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
