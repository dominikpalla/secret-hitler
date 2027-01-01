import React, { ReactElement } from "react";
import { Paper } from "../art/art";
import { PolicyType } from "../types";
import { POLICY_NAMES } from "../utils";

type PolicyDisplayProps = {
  policies: PolicyType[];
  selection?: number;
  /** Without it, the laws cannot be chosen. */
  onClick?: (index: number) => void;
};

/** A hand of laws. */
export default function PolicyDisplay(props: PolicyDisplayProps): ReactElement {
  const { policies, selection, onClick } = props;
  return (
    <div className="policies">
      {policies.map((policy, i) => {
        const className = "policy " + policy.toLowerCase();
        const content = (
          <>
            <Paper party={policy} />
            <span>{POLICY_NAMES[policy]}</span>
          </>
        );
        return onClick ? (
          <button
            key={i}
            type="button"
            className={
              className + " selectable" + (i === selection ? " selected" : "")
            }
            aria-pressed={i === selection}
            onClick={() => onClick(i)}
          >
            {content}
          </button>
        ) : (
          <div key={i} className={className}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
