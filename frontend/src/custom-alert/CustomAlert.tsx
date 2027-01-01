import React, { ReactElement, ReactNode } from "react";

type CustomAlertProps = { show: boolean; children: ReactNode };

/** A dialog in front of the game. The header stays within reach above it. */
export default function CustomAlert(props: CustomAlertProps): ReactElement {
  const className = props.show ? "appear-custom-alert" : "disappear-custom-alert";
  return (
    <div id="alert" className={className}>
      <div id="alert-box" className={className} role="dialog">
        {props.children}
      </div>
    </div>
  );
}
