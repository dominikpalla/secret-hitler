/**
 * The portraits of the players: simple geometric faces, each a combination of a
 * background, a hat or a haircut, and some accessories.
 */
import React, { ReactElement } from "react";

const INK = "#17191c";

const Line = ({ d, width = 2.4 }: { d: string; width?: number }) => (
  <path
    d={d}
    fill="none"
    stroke={INK}
    strokeWidth={width}
    strokeLinecap="round"
  />
);
const Ring = ({ cx, r = 4.5 }: { cx: number; r?: number }) => (
  <circle cx={cx} cy={34} r={r} fill="none" stroke={INK} strokeWidth={2} />
);

const HEADS: Record<string, ReactElement> = {
  bowler: <path d="M19 25c0-20 26-20 26 0zM12 24h40v4H12z" />,
  top: <path d="M21 4h22v21H21zM13 23h38v4H13z" />,
  cap: <path d="M17 25c0-13 30-15 31-2l8 4-39 1z" />,
  cloche: <path d="M16 31c-1-26 33-26 32 0l3 3H13z" />,
  bob: (
    <path d="M15 44c-5-36 39-36 34 0h-6V28c-8 1-16-1-19-4-1 3-2 4-3 5v15z" />
  ),
  bun: (
    <>
      <circle cx={32} cy={9} r={7} />
      <path d="M19 32c-2-22 28-22 26 0-2-6-6-9-13-9s-11 3-13 9z" />
    </>
  ),
  curls: (
    <>
      {[[19, 24], [24, 16], [32, 13], [40, 16], [45, 24], [17, 33], [47, 33]].map(
        ([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r={7} />
        )
      )}
    </>
  ),
  side: (
    <path d="M19 30c-4-20 28-24 27-1-3-5-5-7-8-8-6 4-13 4-16 3-1 2-2 4-3 6z" />
  ),
  bald: <path d="M18 37c-3-4-3-10 0-13l2 13zM46 37c3-4 3-10 0-13l-2 13z" />,
  beret: (
    <path d="M14 23c-3-14 36-20 38-4 0 5-6 5-12 5-8 0-18 3-26-1zM33 9l2-5 3 1-2 5z" />
  ),
  long: (
    <path d="M14 58c3-10 1-20 2-30 2-22 30-22 32 0 1 10-1 20 2 30h-9c4-9 3-20 2-29-4-1-8-4-11-8-3 4-7 7-11 8-1 9-2 20 2 29z" />
  ),
  fez: (
    <>
      <path d="M23 6h18l3 18H20z" />
      <Line d="M32 6c8-4 14 0 15 9" width={1.8} />
      <circle cx={47} cy={17} r={2.4} />
    </>
  ),
  braids: (
    <>
      <path d="M19 32c-3-23 29-23 26 0-2-6-5-9-13-11-8 2-11 5-13 11z" />
      {[36, 43, 50].map((cy) => (
        <React.Fragment key={cy}>
          <circle cx={16} cy={cy} r={4.2} />
          <circle cx={48} cy={cy} r={4.2} />
        </React.Fragment>
      ))}
    </>
  ),
  officer: (
    <>
      <path d="M12 15c8-10 32-10 40 0l-6 7H18zM18 22h28v4H18z" />
      <path d="M17 26h30c-4 5-26 5-30 0z" />
      <circle cx={32} cy={16} r={2.6} fill="#f2c500" />
    </>
  ),
  headscarf: (
    <path d="M14 50C8 8 56 8 50 50l-7 3c5-8 4-18 2-24-7-7-19-7-26 0-2 6-3 16 2 24z" />
  ),
  quiff: (
    <path d="M19 31c-3-12 1-18 6-19 0-8 22-10 20 1 3 5 2 12 0 18-1-5-2-8-5-10-6 2-13 1-17-1-2 3-3 6-4 11z" />
  ),
  sunhat: (
    <>
      <path d="M20 22c0-18 24-18 24 0z" />
      <ellipse cx={32} cy={24} rx={27} ry={4.5} />
      <path d="M20 19h24v3H20z" fill="#fff" />
    </>
  ),
  spiky: (
    <path d="M18 31l-3-12 7 3-1-11 8 7 4-11 5 10 8-6-1 11 6-2-4 12c-3-6-8-9-15-9s-12 3-14 8z" />
  ),
};

const EXTRAS: Record<string, ReactElement> = {
  glasses: (
    <>
      <Ring cx={26} />
      <Ring cx={38} />
      <Line d="M30.500 34h3" />
    </>
  ),
  shades: (
    <path d="M19.500 31h11v3a5.500 5.500 0 0 1-11 0zM33.500 31h11v3a5.500 5.500 0 0 1-11 0zM30 31h4v1.800h-4z" />
  ),
  monocle: (
    <>
      <Ring cx={38} r={5} />
      <Line d="M43 36l3 14" />
    </>
  ),
  eyepatch: (
    <>
      <path d="M32.500 30.500h11v4a5.500 5.500 0 0 1-11 0z" />
      <Line d="M19 27l26 6" width={1.6} />
    </>
  ),
  pearls: (
    <>
      {[[23, 53], [27.5, 55.5], [32, 56.5], [36.5, 55.5], [41, 53]].map(
        ([cx, cy]) => (
          <circle key={cx} cx={cx} cy={cy} r={2.1} fill="#fff" />
        )
      )}
    </>
  ),
  beard: <path d="M20 38c0 20 24 20 24 0-3 4-7 4-12 4s-9 0-12-4z" />,
  pipe: <path d="M36 43h12v-4h6v9H46l-10-3z" />,
  moustache: <path d="M32 40c-3-2-9-1-11 3 4 1 8 1 11-1 3 2 7 2 11 1-2-4-8-5-11-3z" />,
  bowtie: <path d="M22 50l10 5 10-5v11l-10-5-10 5z" />,
  earrings: (
    <>
      <circle cx={18} cy={42} r={3} fill="#f2c500" />
      <circle cx={46} cy={42} r={3} fill="#f2c500" />
    </>
  ),
  headphones: (
    <>
      <path
        d="M16 34C14 6 50 6 48 34"
        fill="none"
        stroke="#fff"
        strokeWidth={3}
      />
      <rect x={12} y={29} width={7} height={12} rx={3} fill="#fff" />
      <rect x={45} y={29} width={7} height={12} rx={3} fill="#fff" />
    </>
  ),
};

const LOOKS: [string, string, string[], string][] = [
  ["#f2c500", "bowler", ["glasses"], "Buřinka a brýle"],
  ["#7fb7be", "bob", ["pearls"], "Mikádo a perly"],
  ["#e08d79", "bald", ["beard"], "Pleš a plnovous"],
  ["#b9c48a", "cloche", [], "Klobouček"],
  ["#c3b1d6", "side", ["pipe"], "Pěšinka a dýmka"],
  ["#8fa3c7", "cap", [], "Bekovka"],
  ["#e9b44c", "bun", ["glasses"], "Drdol a brýle"],
  ["#9bc4a5", "top", ["monocle"], "Cylindr a monokl"],
  ["#d8a7b1", "curls", ["pearls"], "Kudrliny a perly"],
  ["#b7b2a3", "side", ["beard"], "Pěšinka a plnovous"],
  ["#ef8f5a", "beret", ["moustache"], "Baret a knír"],
  ["#a9c9e8", "long", ["shades"], "Dlouhé vlasy a tmavé brýle"],
  ["#d7c9a0", "fez", ["moustache", "bowtie"], "Fez a motýlek"],
  ["#f0b7c6", "braids", [], "Copánky"],
  ["#93aa84", "officer", ["eyepatch"], "Čepice a páska přes oko"],
  ["#c98fb4", "headscarf", ["glasses"], "Šátek a brýle"],
  ["#79c2b0", "quiff", ["headphones"], "Patka a sluchátka"],
  ["#f3d98b", "sunhat", ["earrings"], "Slaměný klobouk a náušnice"],
  ["#9d9bd0", "spiky", [], "Rozcuch"],
];
const CAT = "#dd9a5b";

/** For players who have not chosen yet. */
export const defaultPortrait = "p_default";

/** All portraits a player can choose, as `p1` to `p20`. */
export const portraitNames = Array.from(
  { length: LOOKS.length + 1 },
  (_value, i) => "p" + (i + 1)
);

export function getPortraitLabel(icon: string): string {
  const look = LOOKS[Number(icon.slice(1)) - 1];
  return look ? look[3] : "Kočka";
}

function Cat() {
  return (
    <>
      <rect width={64} height={64} fill={CAT} />
      <path d="M12 64c0-12 10-16 20-16s20 4 20 16z" />
      <path d="M14 10l14 9h8l14-9v26c0 11-8 18-18 18s-18-7-18-18z" />
      <path d="M22 31q5-5 9 1-5 4-9-1zM42 31q-5-5-9 1 5 4 9-1z" fill="#f2c500" />
      <path d="M29 40h6l-3 4z" fill="#f0b7c6" />
      <path
        d="M26 42L10 39M26 45l-15 3M38 42l16-3M38 45l15 3"
        stroke="#fff"
        strokeWidth={1.4}
      />
    </>
  );
}

function Unknown() {
  return (
    <>
      <rect width={64} height={64} fill="#b4beb9" />
      <path
        d="M8 64c0-13 12-15 24-15s24 2 24 15zM32 16c10 0 14 8 14 17S40 50 32 50 18 42 18 33s4-17 14-17z"
        fill="#8b9793"
      />
      <text x={32} y={42} textAnchor="middle" className="face-question">
        ?
      </text>
    </>
  );
}

type FaceProps = { icon?: string };

/** Draws the portrait with the given name, or a stranger if there is none. */
export default function Face({ icon = "p_default" }: FaceProps) {
  const look = LOOKS[Number(icon.slice(1)) - 1];
  let content: ReactElement;
  if (look) {
    const [background, head, extras] = look;
    content = (
      <>
        <rect width={64} height={64} fill={background} />
        <path d="M8 64c0-13 12-15 24-15s24 2 24 15z" />
        <path d="M26 48l6 10 6-10z" fill="#fff" />
        <ellipse cx={32} cy={34} rx={13} ry={16} fill="#fbf7f0" />
        <circle cx={26} cy={34} r={1.7} />
        <circle cx={38} cy={34} r={1.7} />
        <Line d="M32 35l-1.500 5h2.500M28.500 44.500h7" />
        {HEADS[head]}
        {extras.map((extra) => (
          <React.Fragment key={extra}>{EXTRAS[extra]}</React.Fragment>
        ))}
      </>
    );
  } else {
    content = icon === "p20" ? <Cat /> : <Unknown />;
  }
  return (
    <svg viewBox="0 0 64 64" className="face" fill={INK} aria-hidden="true">
      {content}
    </svg>
  );
}
