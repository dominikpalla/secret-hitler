import React, { ReactElement } from "react";

type EventBarProps = { show: boolean; message: string };

/** Announces a new phase of the game across the whole screen. */
export default function EventBar({ show, message }: EventBarProps): ReactElement {
  return (
    <div id="event-bar" className={show ? "show" : ""} aria-live="polite">
      <p>{message}</p>
    </div>
  );
}
