"use client";

import { useEffect } from "react";

/**
 * Marks the student portal for the touch sizing rules in globals.css.
 * Set on <html> so dialogs portalled to <body> get the same sizes.
 */
export default function TouchUi() {
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-touch-ui", "");
    return () => root.removeAttribute("data-touch-ui");
  }, []);

  return null;
}
