import React, { ReactElement } from "react";
import { Paper } from "../art/art";
import { PolicyType } from "../types";

type TrackProps = {
  party: PolicyType;
  label: string;
  count: number;
  /** What each place on the board brings. */
  places: string[];
};

function Track({ party, label, count, places }: TrackProps) {
  return (
    <section className={"track " + party.toLowerCase()}>
      <h2>
        {label}{" "}
        <span>
          {count} / {places.length}
        </span>
      </h2>
      <ol>
        {places.map((place, i) => (
          <li key={i} className={i < count ? "filled" : ""}>
            <Paper key={String(i < count)} party={party} isEmpty={i >= count} />
            <small>{place}</small>
          </li>
        ))}
      </ol>
    </section>
  );
}

const LIBERAL_PLACES = ["", "", "", "", "výhra"];

/** The powers the president gets for each fascist law. */
function getFascistPlaces(playerCount: number): string[] {
  const powers =
    playerCount <= 6
      ? ["", "", "nahlédnutí"]
      : playerCount <= 8
      ? ["", "prověrka", "zvláštní volba"]
      : ["prověrka", "prověrka", "zvláštní volba"];
  return powers.concat("poprava", "poprava a veto", "výhra");
}

type BoardProps = {
  numPlayers: number;
  numFascistPolicies: number;
  numLiberalPolicies: number;
  electionTracker: number;
  drawDeckSize: number;
  discardDeckSize: number;
};

/** The enacted laws, the election tracker and both piles. */
export default function Board(props: BoardProps): ReactElement {
  const { electionTracker, numFascistPolicies } = props;
  return (
    <div className="board">
      <Track
        party={PolicyType.LIBERAL}
        label="Liberální zákony"
        count={props.numLiberalPolicies}
        places={LIBERAL_PLACES}
      />
      <Track
        party={PolicyType.FASCIST}
        label="Fašistické zákony"
        count={numFascistPolicies}
        places={getFascistPlaces(props.numPlayers)}
      />
      {numFascistPolicies >= 3 && numFascistPolicies < 6 && (
        <p className="warning">
          Když teď zvolíte Hitlera kancléřem, fašisté vyhrají.
        </p>
      )}
      <div className="table-state">
        <div className="tracker">
          <ElectionTracker position={electionTracker} />
          <small>neúspěšné vlády</small>
        </div>
        <Pile count={props.drawDeckSize} label="v balíčku" />
        <Pile count={props.discardDeckSize} label="odhozené" />
      </div>
    </div>
  );
}

/** Three failed governments in a row enact the top law of the deck. */
export function ElectionTracker({ position }: { position: number }) {
  return (
    <span
      className="tracker-dots"
      role="img"
      aria-label={`Neúspěšné vlády v řadě: ${position} ze 3`}
    >
      {[1, 2, 3].map((i) => (
        <i key={i} className={i <= position ? "on" : ""} />
      ))}
    </span>
  );
}

function Pile({ count, label }: { count: number; label: string }) {
  return (
    <div className={"pile" + (count === 0 ? " empty" : "")}>
      <span className="pile-cards">
        <Paper isEmpty={count === 0} />
        <b key={count}>{count}</b>
      </span>
      <small>{label}</small>
    </div>
  );
}
