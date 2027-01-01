import { useEffect } from "react";

/** Calls the function when the page goes to the background. */
export default function useHideWhenAway(hide: () => void) {
  useEffect(() => {
    const onChange = () => document.visibilityState === "hidden" && hide();
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  });
}
