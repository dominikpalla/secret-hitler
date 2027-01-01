import React, { ReactElement } from "react";
import { Ballot, Emblem } from "../art/art";
import Face from "../art/face";
import { Role } from "../types";
import { ROLE_NAMES } from "../utils";

/** Whether the player is looking at the game right now. */
export type Presence = "here" | "away" | "stand-in" | "bot";

const PRESENCE_TEXT: Record<Presence, string> = {
  here: "připojení aktivní",
  away: "pryč",
  "stand-in": "hraje bot",
  bot: "bot",
};

type PlayerProps = {
  name: string;
  icon?: string;
  isUser?: boolean;
  /** Without a presence, nothing is shown about the connection. */
  presence?: Presence;
  /** An office, or the founder of the lobby. */
  office?: string;
  officeClass?: string;
  /** The role is only shown if given. */
  role?: Role;
  isBusy?: boolean;
  /** Why the player cannot be chosen, or "". */
  disabledText?: string;
  /** Shows the vote of the player. */
  vote?: boolean;
  isSelected?: boolean;
  onClick?: () => void;
};

/** The card of a player with a portrait, a name and their current state. */
export default function Player(props: PlayerProps): ReactElement {
  const { name, presence, disabledText, office, role, vote } = props;
  const isGone = presence === "away" || presence === "stand-in";
  const className =
    "player" +
    (props.isUser ? " me" : "") +
    (isGone ? " gone" : "") +
    (disabledText ? " disabled" : "") +
    (props.isBusy ? " busy" : "") +
    (props.onClick ? " selectable" : "") +
    (props.isSelected ? " selected" : "");
  const content = (
    <>
      <span className="player-face">
        <Face icon={props.icon} />
        {presence && (
          <i
            className={"dot " + presence}
            role="img"
            aria-label={PRESENCE_TEXT[presence]}
          />
        )}
        {role && <Emblem role={role} />}
        {vote !== undefined && (
          <span className="player-vote">
            <Ballot vote={vote} />
          </span>
        )}
      </span>
      <span className={"player-name" + (name.length > 8 ? " long" : "")}>
        {name}
      </span>
      <span className="tags">
        {office && (
          <small className={"tag " + (props.officeClass || "")}>{office}</small>
        )}
        {role && (
          <small className={"tag " + role.toLowerCase()}>
            {ROLE_NAMES[role]}
          </small>
        )}
        {disabledText && <small className="tag dark">{disabledText}</small>}
        {presence && presence !== "here" && (
          <small className={"tag " + presence}>{PRESENCE_TEXT[presence]}</small>
        )}
        {props.isBusy && <small className="tag busy">na tahu</small>}
      </span>
    </>
  );
  return props.onClick ? (
    <button
      type="button"
      className={className}
      disabled={!!disabledText}
      aria-pressed={!!props.isSelected}
      onClick={props.onClick}
    >
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}
