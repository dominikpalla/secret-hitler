import React, { ReactElement } from "react";
import { Emblem } from "../art/art";
import Face from "../art/face";
import { GameState, Role } from "../types";
import { doFascistsKnowHitler, plural, ROLE_NAMES } from "../utils";

const GOALS: Record<Role, string[]> = {
  [Role.LIBERAL]: [
    "Vyhraješ, když projde 5 liberálních zákonů, nebo když popravíte Hitlera.",
    "Prohraješ, když projde 6 fašistických zákonů, nebo když se Hitler po 3. fašistickém zákonu stane kancléřem.",
    "Měj oči otevřené a všímej si, kdo co prosazuje. Lhát může kdokoli.",
  ],
  [Role.FASCIST]: [
    "Vyhraješ, když projde 6 fašistických zákonů, nebo když se Hitler po 3. fašistickém zákonu stane kancléřem.",
    "Prohraješ, když projde 5 liberálních zákonů, nebo když Hitlera popraví.",
    "Odváděj od Hitlera podezření a zasévej do hry zmatek.",
  ],
  [Role.HITLER]: [
    "Vyhraješ, když projde 6 fašistických zákonů, nebo když se po 3. fašistickém zákonu staneš kancléřem.",
    "Prohraješ, když projde 5 liberálních zákonů, nebo když tě popraví.",
    "Získej si důvěru a nech fašisty, ať ti připraví cestu.",
  ],
};

type RoleInfoProps = { gameState: GameState; user: string };

/** The secret role of the player, and who is in it with them. */
export default function RoleInfo({
  gameState,
  user,
}: RoleInfoProps): ReactElement {
  const { players, playerOrder, icon } = gameState;
  const role = players[user].id!;
  const getOthers = (other: Role) =>
    playerOrder.filter((name) => name !== user && players[name].id === other);
  const fascists = getOthers(Role.FASCIST);
  const hitler = getOthers(Role.HITLER);
  const isHitlerKnown = doFascistsKnowHitler(gameState);

  let note = "Nikoho neznáš. Hitlerem může být kdokoli z ostatních.";
  if (role === Role.HITLER) {
    note = isHitlerKnown
      ? "Tvůj fašista ví, že jsi Hitler."
      : "Tví fašisté nevědí, že jsi Hitler.";
  } else if (role === Role.FASCIST) {
    note = isHitlerKnown
      ? "Hitler o tobě ví."
      : "Kdo je Hitler, nevíš. On o vás ví.";
  }
  const allies = role === Role.LIBERAL ? [] : hitler.concat(fascists);

  return (
    <div className={"role-info " + role.toLowerCase()}>
      <Emblem role={role} />
      <div>
        <h2>{ROLE_NAMES[role]}</h2>
        {allies.length > 0 && (
          <div className="allies">
            <p>{plural(allies.length, "S tebou je", "S tebou jsou", "S tebou jsou")}</p>
            <ul>
              {allies.map((name) => (
                <li key={name}>
                  <Face icon={icon[name]} />
                  <span>
                    <b>{name}</b>
                    <small>{ROLE_NAMES[players[name].id!]}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <p>
          <b>{note}</b>
        </p>
        {GOALS[role].map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </div>
  );
}
