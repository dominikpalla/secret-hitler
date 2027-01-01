import React, { ReactElement } from "react";

type MaxLengthTextFieldProps = {
  label: string;
  value: string;
  maxLength: number;
  onChange: (text: string) => void;
  placeholder?: string;
  isCode?: boolean;
};

/** A labelled text field that trims spaces and limits the length. */
export default function MaxLengthTextField(
  props: MaxLengthTextFieldProps
): ReactElement {
  const onChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const text = event.target.value
      .replace(/\s\s+/g, " ")
      .trimStart()
      .slice(0, props.maxLength);
    props.onChange(props.isCode ? text.toUpperCase() : text);
  };
  return (
    <label className="field">
      {props.label}
      <input
        className={"MaxLengthTextField" + (props.isCode ? " code" : "")}
        value={props.value}
        onChange={onChange}
        placeholder={props.placeholder}
        autoComplete="off"
        autoCapitalize={props.isCode ? "characters" : "words"}
        spellCheck={false}
      />
    </label>
  );
}
