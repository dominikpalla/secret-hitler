import React, { ReactElement, useEffect, useState } from "react";
import { Emblem, Paper } from "../art/art";
import { PolicyType, Role } from "../types";
import ButtonPrompt from "./ButtonPrompt";

type InvestigationAlertProps = {
  party: PolicyType;
  target: string;
  hideAlert: () => void;
};

/** Turns over the party membership card of the investigated player. */
export default function InvestigationAlert(
  props: InvestigationAlertProps
): ReactElement {
  const [isTurned, setIsTurned] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsTurned(true), 1000);
    return () => clearTimeout(timer);
  }, []);
  const isLiberal = props.party === PolicyType.LIBERAL;
  return (
    <ButtonPrompt
      label="Výsledek prověrky"
      buttonOnClick={props.hideAlert}
      buttonDisabled={!isTurned}
      buttonText="Rozumím"
      renderFooter={() => (
        <>
          <p
            className={"big-text" + (isTurned ? "" : " unseen")}
            aria-live="polite"
          >
            {isTurned
              ? `${props.target}: ${
                  isLiberal ? "liberální" : "fašistická"
                } strana`
              : props.target}
          </p>
          <p>Komu a co o tom řekneš, je na tobě. Můžeš i lhát.</p>
        </>
      )}
    >
      <div className={"flip" + (isTurned ? " turned" : "")}>
        <div className="flip-back">
          <Paper />
        </div>
        <div className="flip-front">
          {isTurned && (
            <Emblem role={isLiberal ? Role.LIBERAL : Role.FASCIST} />
          )}
        </div>
      </div>
    </ButtonPrompt>
  );
}
