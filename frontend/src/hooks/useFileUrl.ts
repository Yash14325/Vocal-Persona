import { useState, useEffect } from "react";
export function useFileUrl(file?: File) {
  const [url, set] = useState("");
  useEffect(() => {
    if (!file) return;
    const local = URL.createObjectURL(file);
    const id = window.setTimeout(() => set(local), 0);
    return () => {
      window.clearTimeout(id);
      URL.revokeObjectURL(local);
    };
  }, [file]);
  return file ? url : "";
}
