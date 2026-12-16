import { createContext } from "react";

export type ToastFn = (t: { tone: "ok" | "error"; text: string }) => void;

export const ToastContext = createContext<ToastFn>(() => {});
