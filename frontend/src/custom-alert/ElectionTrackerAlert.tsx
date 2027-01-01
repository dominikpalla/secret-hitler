import React, { ReactElement } from "react";
import { ElectionTracker } from "../board/Board";
import ButtonPrompt from "./ButtonPrompt";

type ElectionTrackerAlertProps = {
  trackerPosition: number;
  closeAlert: () => void;
};

export default function ElectionTrackerAlert({
  trackerPosition,
  closeAlert,
}: ElectionTrackerAlertProps): ReactElement {
  return (
    <ButtonPrompt
      label="Vláda neuspěla"
      buttonText="Rozumím"
      buttonOnClick={closeAlert}
      footerText="Ukazatel se posune pokaždé, když vláda neprojde nebo nepřijme žádný zákon. Každý přijatý zákon ho vrátí na začátek."
    >
      <div className="big-tracker">
        <ElectionTracker position={trackerPosition} />
        <p>{trackerPosition}. neúspěch ze 3</p>
      </div>
      <p className="warning">
        {trackerPosition === 3
          ? "Vrchní zákon z balíčku teď platí bez hlasování. Prezident nezískává žádnou pravomoc a minulá vláda smí znovu kandidovat."
          : "Po 3. neúspěchu začne platit vrchní zákon z balíčku."}
      </p>
    </ButtonPrompt>
  );
}
