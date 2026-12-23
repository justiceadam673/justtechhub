"use client";

import { useEffect } from "react";
import { DRAFT_KEY } from "@/lib/project-form";

/** The form has arrived, so its answers no longer need to stay in the browser. */
export function ClearDraft() {
  useEffect(() => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // Storage is blocked, so nothing was saved.
    }
  }, []);
  return null;
}
