import React, { ReactElement, ReactNode } from "react";

type ButtonPromptProps = {
  label?: string;
  renderLabel?: () => ReactNode;
  headerText?: string;
  renderHeader?: () => ReactNode;
  children?: ReactNode;
  footerText?: string;
  renderFooter?: () => ReactNode;
  buttonText?: string;
  buttonOnClick?: () => void;
  buttonDisabled?: boolean;
  renderButton?: () => ReactNode;
};

/** The contents of a dialog: a heading, a text, some contents and a button. */
export default function ButtonPrompt(props: ButtonPromptProps): ReactElement {
  return (
    <>
      {props.renderLabel ? props.renderLabel() : <h2>{props.label}</h2>}
      {props.renderHeader
        ? props.renderHeader()
        : props.headerText && <p>{props.headerText}</p>}
      {props.children}
      {props.renderFooter
        ? props.renderFooter()
        : props.footerText && <p>{props.footerText}</p>}
      <div className="prompt-buttons">
        {props.renderButton ? (
          props.renderButton()
        ) : (
          <button
            id="prompt-button"
            className="primary"
            disabled={props.buttonDisabled}
            onClick={props.buttonOnClick}
          >
            {props.buttonText || "Potvrdit"}
          </button>
        )}
      </div>
    </>
  );
}
