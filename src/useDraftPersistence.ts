import { useEffect, useRef, useState } from "react";
import {
  persistDraft,
  readLocal,
  writeLocal,
  type Draft,
  getStorageIssues,
} from "./workspace";
import { keepRevision } from "./archive";
export function useDraftPersistence(draft: Draft, initialRevision?: string) {
  const writer = useRef(crypto.randomUUID()),
    expected = useRef(initialRevision ?? "legacy"),
    current = useRef(draft),
    blocked = useRef<Draft | null>(null);
  current.current = draft;
  const [status, setStatus] = useState<"saved" | "error" | "conflict">("saved"),
    [conflict, setConflict] = useState<Draft | null>(null),
    [historyWarning, setHistoryWarning] = useState(""),
    [tick, setTick] = useState(0),
    [issues, setIssues] = useState(getStorageIssues);
  useEffect(() => {
    const issue = () => {
      setIssues(getStorageIssues());
      setTick((x) => x + 1);
    };
    window.addEventListener("cv-storage-issue", issue);
    const storage = (event: StorageEvent) => {
      if (event.key !== "cv-draft" && event.key !== null) return;
      const latest = readLocal<Draft | null>("cv-draft", null);
      if (!latest) {
        setTick((x) => x + 1);
        return;
      }
      if (latest.writer === writer.current) return;
      if (
        latest.code === current.current.code &&
        latest.input === current.current.input &&
        latest.example === current.current.example
      ) {
        expected.current = latest.revision ?? "legacy";
        blocked.current = null;
        setConflict(null);
        setStatus("saved");
      } else {
        blocked.current = latest;
        setConflict(latest);
        setStatus("conflict");
        void keepRevision(latest, "Bản từ tab khác").catch(() => {});
      }
    };
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("cv-storage-issue", issue);
      window.removeEventListener("storage", storage);
    };
  }, []);
  useEffect(() => {
    if (blocked.current) {
      setStatus("conflict");
      return;
    }
    const result = persistDraft(
      { code: draft.code, input: draft.input, example: draft.example },
      writer.current,
      expected.current,
    );
    if (result.ok) {
      expected.current = result.draft.revision ?? "legacy";
      setStatus("saved");
    } else if (result.kind === "conflict") {
      blocked.current = result.draft;
      setConflict(result.draft);
      setStatus("conflict");
    } else setStatus("error");
  }, [draft.code, draft.input, draft.example, tick]);
  useEffect(() => {
    if (status !== "saved") return;
    const timer = setTimeout(() => {
      void keepRevision(draft)
        .then(() => setHistoryWarning(""))
        .catch((e) =>
          setHistoryWarning(
            e instanceof Error ? e.message : "Lịch sử chưa sẵn sàng.",
          ),
        );
    }, 1200);
    return () => clearTimeout(timer);
  }, [draft.code, draft.input, draft.example, status]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (status !== "saved") {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);
  async function keepMine() {
    const latest = readLocal<Draft | null>("cv-draft", null);
    if (latest) {
      try {
        await keepRevision(latest, "Trước khi giữ bản của tab này");
      } catch {
        const list = readLocal<
          {
            id: string;
            name: string;
            code: string;
            input: string;
            date: string;
          }[]
        >("cv-saved", []);
        if (
          !writeLocal("cv-saved", [
            {
              id: crypto.randomUUID(),
              name: "Bản từ tab khác",
              code: latest.code,
              input: latest.input,
              date: new Date().toLocaleString("vi-VN"),
            },
            ...list,
          ])
        )
          return false;
      }
    }
    const now = readLocal<Draft | null>("cv-draft", null);
    if ((now?.revision ?? "legacy") !== (latest?.revision ?? "legacy")) {
      blocked.current = now;
      setConflict(now);
      setStatus("conflict");
      return false;
    }
    expected.current = now?.revision ?? "legacy";
    blocked.current = null;
    setConflict(null);
    setTick((x) => x + 1);
    return true;
  }
  function acceptRemote() {
    const latest = readLocal<Draft | null>("cv-draft", null);
    if (latest) {
      expected.current = latest.revision ?? "legacy";
      blocked.current = null;
      setConflict(null);
    }
    return latest;
  }
  return { status, conflict, issues, historyWarning, keepMine, acceptRemote };
}
