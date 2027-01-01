/** The drawings on the table: laws, ballots and the emblems of the roles. */
import React from "react";
import { PolicyType, Role } from "../types";

const INK = "#17191c";
const PAPER = "#fbf7f0";
const YELLOW = "#f2c500";
const LIBERAL = "#14658c";
const FASCIST = "#bf2f1e";

type PaperProps = {
  /** Without a party, the paper lies face down. */
  party?: PolicyType;
  /** An empty place for a law is only outlined. */
  isEmpty?: boolean;
};

/** A law. Liberal laws carry a paragraph sign, fascist ones a stamp. */
export function Paper({ party, isEmpty }: PaperProps) {
  const sheet = "M2 2h27l9 9v39H2z";
  let content;
  if (isEmpty) {
    content = (
      <path
        d={sheet}
        fill="none"
        stroke="#7d8a85"
        strokeWidth={1.5}
        strokeDasharray="3 3"
      />
    );
  } else if (party === PolicyType.LIBERAL) {
    content = (
      <>
        <path d={sheet} fill="#fff" stroke={LIBERAL} strokeWidth={3} />
        <text x={20} y={29} textAnchor="middle" className="paper-sign">
          §
        </text>
        <path
          d="M9 36h22M9 41h22M9 46h13"
          stroke={LIBERAL}
          strokeWidth={2}
          fill="none"
        />
      </>
    );
  } else if (party === PolicyType.FASCIST) {
    content = (
      <>
        <path d={sheet} fill={FASCIST} stroke={FASCIST} strokeWidth={3} />
        <circle cx={20} cy={24} r={11} fill={YELLOW} />
        <path d="M18 16h4l-1 10h-2zM18 28h4v4h-4z" fill={INK} />
        <path
          d="M9 41h22M9 46h22"
          stroke="#f0aba2"
          strokeWidth={2}
          fill="none"
        />
      </>
    );
  } else {
    content = (
      <>
        <path d={sheet} fill={INK} stroke={INK} strokeWidth={3} />
        <circle cx={20} cy={27} r={9} fill={YELLOW} />
        <path d="M14 24q6 2.500 12 0c.5 7-2 11-6 12-4-1-6.500-5-6-12z" fill={INK} />
      </>
    );
  }
  return (
    <svg viewBox="0 0 40 52" className="paper" aria-hidden="true">
      {content}
    </svg>
  );
}

/** The mask of Hitler, which is also the logo of the game. */
function Mask() {
  return (
    <>
      <path d="M18 20q22 9 44 0c2 24-5 42-22 46C23 62 16 44 18 20z" fill={PAPER} />
      <path d="M40 24.500q12 0 22-4.500c2 24-5 42-22 46z" fill={INK} />
      <path d="M25 34q6-5 11 1-6 4-11-1z" fill={INK} />
      <path d="M44 35q5-6 11-1-5 5-11 1z" fill={YELLOW} />
      <path
        d="M30 51q5 4 10 4"
        stroke={INK}
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M40 55q6-1 10-7"
        stroke={YELLOW}
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
      />
    </>
  );
}

/** The emblem of a role: scales, a megaphone or a mask. */
export function Emblem({ role }: { role: Role }) {
  let content;
  if (role === Role.LIBERAL) {
    content = (
      <g fill={LIBERAL}>
        <circle cx={40} cy={40} r={38} fill="#fff" stroke={LIBERAL} strokeWidth={3} />
        <path d="M38 16h4v42h-4zM28 58h24v5H28zM16 22h48v4H16z" />
        <path d="M10 42h20a10 10 0 0 1-20 0zM50 42h20a10 10 0 0 1-20 0z" />
        <path
          d="M20 25l-9 17M20 25l9 17M60 25l-9 17M60 25l9 17"
          stroke={LIBERAL}
          strokeWidth={2}
          fill="none"
        />
      </g>
    );
  } else if (role === Role.FASCIST) {
    content = (
      <>
        <circle cx={40} cy={40} r={38} fill={YELLOW} stroke={FASCIST} strokeWidth={3} />
        <path
          d="M16 33h14l26-15v44L30 47H16zM22 48h9l4 15h-9z"
          fill={FASCIST}
        />
        <path
          d="M62 32l8-4M63 40h9M62 48l8 4"
          stroke={FASCIST}
          strokeWidth={4}
          strokeLinecap="round"
        />
      </>
    );
  } else {
    content = (
      <>
        <circle cx={40} cy={40} r={38} fill={YELLOW} stroke={INK} strokeWidth={3} />
        <Mask />
      </>
    );
  }
  return (
    <svg viewBox="0 0 80 80" className="emblem" aria-hidden="true">
      {content}
    </svg>
  );
}

/** The portrait in the line-up that hides behind a mask. */
export function MaskedFace() {
  return (
    <svg viewBox="8 8 64 64" className="face" aria-hidden="true">
      <rect x={8} y={8} width={64} height={64} fill={YELLOW} />
      <Mask />
    </svg>
  );
}

/** A ballot with a big cross or tick, filled in by hand. */
export function Ballot({ vote }: { vote: boolean }) {
  return (
    <svg viewBox="0 0 100 74" className="ballot-art" aria-hidden="true">
      <path d="M3 3h94v68H3z" fill={vote ? "#fff" : INK} stroke={INK} strokeWidth={4} />
      <path
        d={vote ? "M36 21l10 11 19-22" : "M38 11l24 21M62 11L38 32"}
        stroke={vote ? "#0c6b49" : YELLOW}
        strokeWidth={7}
        fill="none"
      />
      <text
        x={50}
        y={62}
        textAnchor="middle"
        className="ballot-text"
        fill={vote ? INK : "#fff"}
      >
        {vote ? "ANO" : "NE"}
      </text>
    </svg>
  );
}
