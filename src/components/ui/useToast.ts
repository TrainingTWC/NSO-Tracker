import { useContext } from "react";
import { ToastContext, type ToastFn } from "./toast-context";

export function useToast(): ToastFn {
  return useContext(ToastContext);
}
