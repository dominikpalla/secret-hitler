import React, { ReactElement, useEffect, useState } from "react";
import { Paper } from "../art/art";
import { PolicyType } from "../types";
import { POLICY_NAMES } from "../utils";
import ButtonPrompt from "./ButtonPrompt";

type PolicyEnactedAlertProps = {
  policyType: PolicyType;
  hideAlert: () => void;
};

/** Turns over the law that was just enacted. */
export default function PolicyEnactedAlert({
  policyType,
  hideAlert,
}: PolicyEnactedAlertProps): ReactElement {
  const [isTurned, setIsTurned] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsTurned(true), 500);
    return () => clearTimeout(timer);
  }, []);
  return (
    <ButtonPrompt
      label="Nový zákon"
      buttonText="Rozumím"
      buttonOnClick={hideAlert}
      renderFooter={() => (
        <p
          className={
            "big-text " + policyType.toLowerCase() + (isTurned ? "" : " unseen")
          }
        >
          {POLICY_NAMES[policyType]}
        </p>
      )}
    >
      <div className={"flip" + (isTurned ? " turned" : "")}>
        <div className="flip-back">
          <Paper />
        </div>
        <div className="flip-front">
          <Paper party={policyType} />
        </div>
      </div>
    </ButtonPrompt>
  );
}
