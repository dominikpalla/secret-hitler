import React, { ReactElement, ReactNode } from "react";

type StatusBarProps = {
  text: string;
  /** Whether the game waits for this player. */
  isMine: boolean;
  children?: ReactNode;
};

/** Tells what the game is waiting for. */
export default function StatusBar(props: StatusBarProps): ReactElement {
  return (
    <section id="status-bar" className={props.isMine ? "mine" : ""}>
      <p id="status-bar-text" key={props.text} aria-live="polite">
        {props.text || "\u00a0"}
      </p>
      {props.children}
    </section>
  );
}
