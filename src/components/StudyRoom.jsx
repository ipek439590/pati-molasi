/**
 * StudyRoom — oda, sandalye, masa ve dizüstü bilgisayar.
 *
 * Sahne üst üste binen katmanlardan oluşur:
 *   1. Oda arka planı + sandalye sırtı
 *   2. Pati'nin arka yuvası (gövde ve kafa buraya çizilir)
 *   3. Masa ve dizüstü (Pati'nin alt gövdesinin önünde)
 *   4. Pati'nin ön yuvası (kollar ve patiler klavyenin üstünde)
 *
 * Bileşen, Pati'nin oturduğu ve yere indiği noktaları ANCHORS ile, sahne
 * öğesini ve yuvaları da onReady ile dışarı verir. Mobilya hep masada kalır.
 */
import { useEffect, useState } from 'react';
import { KEYS, toPoints } from './room/sceneGeometry.js';
import { COLORS } from './cat/PatiArt.jsx';

export { ANCHORS } from './room/sceneGeometry.js';

const LINE = COLORS.line;

function RoomBackground() {
  return (
    <svg className="scene-layer" viewBox="0 0 480 360" aria-hidden="true">
      {/* Halı */}
      <ellipse cx="240" cy="351" rx="228" ry="11" fill="#F0DAD3" />

      {/* Pencere ve perde */}
      <line x1="16" y1="17" x2="168" y2="17" stroke={LINE} strokeWidth="3" strokeLinecap="round" />
      <rect x="34" y="24" width="118" height="108" rx="10" fill="#E5EDE3" stroke={LINE} strokeWidth="3" />
      <path d="M48 52 q8 -10 18 -4 q8 -8 16 2 q8 0 6 8 h-40 q-6 -4 0 -6 Z" fill="#FFFDF8" opacity="0.9" />
      <path d="M37 110 Q66 92 96 104 T149 98 L149 129 L37 129 Z" fill="#B9C8AA" />
      <line x1="93" y1="26" x2="93" y2="130" stroke={LINE} strokeWidth="2.5" />
      <line x1="36" y1="80" x2="150" y2="80" stroke={LINE} strokeWidth="2.5" />
      <rect x="26" y="129" width="134" height="9" rx="4" fill="#EADBC6" stroke={LINE} strokeWidth="2.5" />
      <path d="M20 18 Q46 64 30 142 L18 142 Z" fill="#DDA7AE" stroke={LINE} strokeWidth="2.5" strokeLinejoin="round" />

      {/* Duvar çerçevesi */}
      <rect x="358" y="18" width="46" height="34" rx="4" fill="#FFFAF2" stroke={LINE} strokeWidth="2.5" />
      <g fill="#D99AA4">
        <circle cx="381" cy="39" r="5" />
        <circle cx="373" cy="31" r="2.4" />
        <circle cx="380" cy="27.5" r="2.4" />
        <circle cx="387.5" cy="29" r="2.4" />
        <circle cx="391" cy="35" r="2.2" />
      </g>

      {/* Raf, kitaplar ve bitki */}
      <rect x="314" y="96" width="140" height="7" rx="3" fill="#D9BC98" stroke={LINE} strokeWidth="2.5" />
      <rect x="326" y="62" width="11" height="34" rx="2" fill="#D99AA4" stroke={LINE} strokeWidth="2.2" />
      <rect x="338" y="68" width="10" height="28" rx="2" fill="#A9B99B" stroke={LINE} strokeWidth="2.2" />
      <rect x="349" y="58" width="12" height="38" rx="2" fill="#F4E8D6" stroke={LINE} strokeWidth="2.2" />
      <rect x="364" y="66" width="10" height="30" rx="2" transform="rotate(14 369 96)" fill="#E7C6A0" stroke={LINE} strokeWidth="2.2" />
      <path d="M414 80 L438 80 L435 96 L417 96 Z" fill="#E3B3A5" stroke={LINE} strokeWidth="2.2" strokeLinejoin="round" />
      <g fill="#93A984" stroke={LINE} strokeWidth="2">
        <path d="M426 80 C418 66 410 64 404 68 C410 72 416 76 426 80 Z" />
        <path d="M426 80 C430 64 438 58 446 60 C442 68 436 74 426 80 Z" />
        <path d="M424 96 C424 112 418 124 410 128 C412 118 416 108 424 96 Z" />
        <path d="M432 96 C436 110 442 116 450 118 C446 110 440 102 432 96 Z" />
      </g>

      {/* Sandalye sırtı (Pati'nin arkasında) */}
      <path
        d="M166 236 L166 148 Q166 126 190 126 L290 126 Q314 126 314 148 L314 236 Z"
        fill="#A9B99B"
        stroke={LINE}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M178 230 L178 150 Q178 138 192 138 L288 138 Q302 138 302 150 L302 230" fill="none" stroke="#BFCDB2" strokeWidth="3" />
    </svg>
  );
}

function DeskAndLaptop() {
  return (
    <svg className="scene-layer" viewBox="0 0 480 360" aria-hidden="true">
      {/* Masa */}
      <rect x="60" y="270" width="15" height="81" rx="3" fill="#C9A882" stroke={LINE} strokeWidth="3" />
      <rect x="405" y="270" width="15" height="81" rx="3" fill="#C9A882" stroke={LINE} strokeWidth="3" />
      <polygon points="80,176 400,176 434,262 46,262" fill="#E8CFB0" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M96 196 L150 196 M330 238 L392 238 M70 248 L120 248" stroke="#D8BB98" strokeWidth="2" strokeLinecap="round" />
      <polygon points="46,262 434,262 434,277 46,277" fill="#D4B590" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
      <rect x="186" y="277" width="108" height="20" rx="4" fill="#DDC19E" stroke={LINE} strokeWidth="2.5" />
      <circle cx="240" cy="287" r="3" fill={LINE} />

      {/* Kitaplar ve kupa */}
      <g stroke={LINE} strokeWidth="2.2" strokeLinejoin="round">
        <polygon points="92,186 148,184 150,194 94,197" fill="#A9B99B" />
        <polygon points="96,177 146,175 148,184 98,186" fill="#D99AA4" />
        <path d="M112 224 L112 244 Q112 250 118 250 L132 250 Q138 250 138 244 L138 224 Z" fill="#FFF9F1" />
        <path d="M138 229 Q147 229 147 236 Q147 243 138 243" fill="none" />
        <ellipse cx="125" cy="224" rx="13" ry="3.5" fill="#B9845E" />
      </g>
      <g className="steam" fill="none" stroke="#C9B6A6" strokeWidth="2" strokeLinecap="round">
        <path d="M120 216 q-4 -6 0 -11 q4 -5 0 -10" />
        <path d="M130 216 q-4 -6 0 -11 q4 -5 0 -10" />
      </g>

      {/* Dizüstü — ekran Pati'ye dönük, hafif açılı */}
      <polygon points="164,264 352,258 356,264 168,270" fill="#C9AB86" opacity="0.7" />
      <polygon points="178,186 324,181 341,224 161,230" fill="#EAE2D9" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
      <g fill="#FFFCF7" stroke="#9A857A" strokeWidth="0.8">
        {KEYS.map((k) => (
          <polygon key={k.id} points={toPoints(k.points)} />
        ))}
      </g>
      <polygon points="161,230 341,224 349,259 169,265" fill="#B5C4AA" stroke={LINE} strokeWidth="3" strokeLinejoin="round" />
      <line x1="163" y1="231" x2="340" y2="225" stroke="#8FA382" strokeWidth="2.5" />
      <g fill="#F7EFE4">
        <circle cx="256" cy="247" r="4.6" />
        <circle cx="249.5" cy="240.5" r="2" />
        <circle cx="255" cy="238" r="2" />
        <circle cx="261" cy="239" r="2" />
        <circle cx="264" cy="244" r="1.8" />
      </g>
    </svg>
  );
}

export default function StudyRoom({ onReady, catAway = false }) {
  const [scene, setScene] = useState(null);
  const [back, setBack] = useState(null);
  const [front, setFront] = useState(null);

  useEffect(() => {
    if (scene && back && front) onReady?.({ scene, back, front });
  }, [scene, back, front, onReady]);

  return (
    <figure className="study-room" aria-label="Pati'nin çalışma masası">
      <div className="scene" ref={setScene}>
        <RoomBackground />
        <div className="cat-slot" ref={setBack} />
        <DeskAndLaptop />
        <div className="cat-slot" ref={setFront} />
      </div>
      <figcaption className="sr-only">
        {catAway ? 'Pati masadan kalktı, sayfada geziniyor.' : 'Pati dizüstü bilgisayarının başında oturuyor.'}
      </figcaption>
    </figure>
  );
}
