import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Cpu,
  Download,
  LoaderCircle,
  MessageSquare,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  buildUserMessage,
  shortHistory,
  type AIContext,
  type ChatTurn,
} from "./context";
import {
  MODEL_DOWNLOAD_MB,
  MODEL_NAME,
  type AIRequest,
  type AIResponse,
} from "./model";
type Status =
  | "checking"
  | "unsupported"
  | "idle"
  | "loading"
  | "ready"
  | "generating"
  | "deleting"
  | "error";
interface Message extends ChatTurn {
  id: number;
}
export default function Assistant({
  context,
  onClose,
}: {
  context: AIContext;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<Status>("checking"),
    [fp16, setFp16] = useState(false),
    [progress, setProgress] = useState(0),
    [progressText, setProgressText] = useState(""),
    [error, setError] = useState(""),
    [question, setQuestion] = useState(""),
    [attach, setAttach] = useState(true),
    [messages, setMessages] = useState<Message[]>([]);
  const worker = useRef<Worker | null>(null),
    serial = useRef(0),
    activeId = useRef(0),
    scroll = useRef<HTMLDivElement>(null),
    lastPing = useRef(Date.now()),
    loadingSince = useRef(0);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const adapter = await navigator.gpu?.requestAdapter({
          powerPreference: "high-performance",
        });
        if (!alive) return;
        if (!adapter) {
          setStatus("unsupported");
          return;
        }
        setFp16(adapter.features.has("shader-f16"));
        setStatus("idle");
      } catch {
        if (alive) setStatus("unsupported");
      }
    })();
    return () => {
      alive = false;
      worker.current?.terminate();
      worker.current = null;
    };
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo({
      top: scroll.current.scrollHeight,
      behavior: "auto",
    });
  }, [messages, progress, status]);
  const release = () => {
    worker.current?.terminate();
    worker.current = null;
    activeId.current = 0;
    setStatus("idle");
    setProgress(0);
  };
  useEffect(() => {
    if (
      status !== "loading" &&
      status !== "generating" &&
      status !== "deleting"
    )
      return;
    const timer = setInterval(() => {
      const inactive = Date.now() - lastPing.current;
      if (
        inactive > (status === "generating" ? 90000 : 180000) ||
        (status === "loading" &&
          Date.now() - loadingSince.current > 15 * 60 * 1000)
      ) {
        worker.current?.terminate();
        worker.current = null;
        setError(
          "AI đã dừng vì không phản hồi trong thời gian cho phép. Bạn có thể tải lại; các tệp đã cache vẫn được giữ.",
        );
        setStatus("error");
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [status]);
  const createWorker = () => {
    worker.current?.terminate();
    const w = new Worker(new URL("./ai.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    w.onmessage = (event: MessageEvent<AIResponse>) => {
      if (worker.current !== w) return;
      const message = event.data;
      lastPing.current = Date.now();
      if (message.type === "progress") {
        setProgress(Math.max(0, Math.min(1, message.progress)));
        setProgressText(message.text);
      } else if (message.type === "ready") {
        setStatus("ready");
        setProgress(1);
        setError("");
      } else if (message.type === "delta" && message.id === activeId.current)
        setMessages((items) =>
          items.map((m) =>
            m.id === message.id
              ? { ...m, content: m.content + message.text }
              : m,
          ),
        );
      else if (message.type === "done" && message.id === activeId.current) {
        setMessages((items) =>
          items.filter((m) => m.id !== message.id || m.content.length > 0),
        );
        activeId.current = 0;
        setStatus("ready");
      } else if (message.type === "cache-deleted") {
        release();
        setProgressText("Đã xóa mô hình AI đã tải khỏi cache của ứng dụng.");
      } else if (message.type === "error") {
        setError(message.message);
        if (message.id) {
          setMessages((items) =>
            items.filter((m) => m.id !== message.id || m.content.length > 0),
          );
          activeId.current = 0;
          setStatus("ready");
        } else {
          w.terminate();
          worker.current = null;
          setStatus("error");
        }
      }
    };
    w.onerror = () => {
      if (worker.current === w) {
        w.terminate();
        worker.current = null;
        setError(
          "Không khởi động được AI. Kiểm tra trình duyệt, dung lượng trống và kết nối mạng rồi thử lại.",
        );
        setStatus("error");
      }
    };
    return w;
  };
  const load = () => {
    setError("");
    setProgress(0);
    setProgressText("Đang kết nối tới kho mô hình công khai…");
    setStatus("loading");
    lastPing.current = loadingSince.current = Date.now();
    createWorker().postMessage({ type: "load", fp16 } satisfies AIRequest);
  };
  const ask = () => {
    const text = question.trim();
    if (!text || status !== "ready" || !worker.current) return;
    const history = shortHistory(
        messages.map(({ role, content }) => ({ role, content })),
      ),
      id = ++serial.current,
      userId = ++serial.current;
    const content = buildUserMessage(text, attach ? context : undefined);
    setMessages((items) => [
      ...items,
      { id: userId, role: "user", content: text },
      { id, role: "assistant", content: "" },
    ]);
    setQuestion("");
    setError("");
    setStatus("generating");
    activeId.current = id;
    lastPing.current = Date.now();
    worker.current.postMessage({
      type: "ask",
      id,
      messages: [...history, { role: "user", content }],
    } satisfies AIRequest);
  };
  const isBusy = ["loading", "generating", "deleting"].includes(status),
    canLoad = ["idle", "error"].includes(status);
  return (
    <aside className="ai-drawer" aria-label="Trợ lý AI về code">
      <div className="ai-header">
        <span className="ai-title">
          <Sparkles size={19} /> Hỏi AI về code <b>0đ</b>
        </span>
        <button
          className="icon-button"
          aria-label="Đóng trợ lý AI"
          onClick={onClose}
        >
          <X size={19} />
        </button>
      </div>
      <div className="ai-privacy">
        <ShieldCheck size={15} />
        <span>
          Chạy trên thiết bị · Không API key · Code không gửi ra ngoài
        </span>
      </div>
      <div className="ai-content" ref={scroll}>
        <div className="ai-model">
          <div>
            <Cpu size={17} />
            <strong>{MODEL_NAME}</strong>
            <span>
              {status === "ready" || status === "generating"
                ? "Đã sẵn sàng"
                : status === "loading"
                  ? "Đang tải"
                  : "AI cục bộ"}
            </span>
          </div>
          <p>
            Hỏi về code, lỗi, thuật toán hoặc bước đang xem. AI nhỏ có thể trả
            lời sai; hãy đối chiếu với kết quả chạy.
          </p>
          {status === "checking" && (
            <p className="ai-status">
              <LoaderCircle className="ai-spin" size={15} /> Đang kiểm tra
              WebGPU…
            </p>
          )}
          {status === "unsupported" && (
            <div className="ai-unavailable">
              <AlertCircle size={19} />
              <p>
                Trình duyệt hoặc GPU hiện tại chưa hỗ trợ AI cục bộ. Thử
                Chrome/Edge bản mới trên máy có WebGPU và khoảng 2 GB bộ nhớ GPU
                khả dụng. Các chức năng chạy và trực quan hóa C++ vẫn sử dụng
                bình thường.
              </p>
            </div>
          )}
          {canLoad && (
            <>
              <p className="ai-download-note">
                Lần đầu tải khoảng <b>{MODEL_DOWNLOAD_MB} MB</b> từ Hugging Face
                và thư viện MLC. Mô hình được cache để lần sau tải nhanh hơn.
                Cần mạng, dung lượng lưu trữ và bộ nhớ GPU; không mất phí API.
              </p>
              <button className="run-button ai-load" onClick={load}>
                <Download size={15} /> Tải AI miễn phí
              </button>
            </>
          )}
          {status === "loading" && (
            <div className="ai-progress">
              <div>
                <LoaderCircle className="ai-spin" size={15} />
                <span>Đang tải và khởi tạo AI</span>
                <b>{Math.round(progress * 100)}%</b>
              </div>
              <progress aria-label="Tiến độ tải AI" value={progress} max={1} />
              <small>{progressText}</small>
              <button className="secondary" onClick={release}>
                <Square size={12} /> Hủy tải
              </button>
            </div>
          )}
          {(status === "ready" || status === "generating") && (
            <div className="ai-loaded">
              <Check size={14} />
              <span>Mô hình đã chạy trên GPU của thiết bị.</span>
              <button onClick={release}>Giải phóng GPU</button>
            </div>
          )}
          {status === "deleting" && (
            <p className="ai-status">
              <LoaderCircle className="ai-spin" size={15} /> Đang xóa cache mô
              hình…
            </p>
          )}
        </div>
        {error && (
          <div className="ai-error" role="alert">
            <AlertCircle size={16} />
            <p>{error}</p>
          </div>
        )}
        {!messages.length && (
          <div className="ai-intro">
            <MessageSquare size={27} />
            <h3>Cùng hiểu code của bạn</h3>
            <p>Bạn có thể hỏi bằng tiếng Việt, chẳng hạn:</p>
            <div className="ai-suggestions">
              {[
                "Giải thích đoạn code này cho người mới học.",
                "Vì sao biến này thay đổi ở bước hiện tại?",
                "Code của mình đang sai ở đâu?",
              ].map((q) => (
                <button key={q} onClick={() => setQuestion(q)}>
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}
        <div
          className="ai-messages"
          aria-live="polite"
          aria-relevant="additions text"
        >
          {messages.map((m) => (
            <article className={`ai-message ${m.role}`} key={m.id}>
              <small>{m.role === "user" ? "BẠN" : "CODEVISION AI"}</small>
              <MessageBody text={m.content} />
              {!m.content && status === "generating" && (
                <span className="ai-status">
                  <LoaderCircle className="ai-spin" size={14} /> Đang suy nghĩ…
                </span>
              )}
            </article>
          ))}
        </div>
      </div>
      <div className="ai-composer">
        <label className="ai-attach">
          <input
            type="checkbox"
            checked={attach}
            onChange={(e) => setAttach(e.target.checked)}
          />
          Đính kèm code, lỗi và bước đang xem <span>Dòng {context.line}</span>
        </label>
        <textarea
          aria-label="Câu hỏi cho AI"
          value={question}
          maxLength={1500}
          placeholder="Mình chưa hiểu đoạn code này…"
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (
              e.key === "Enter" &&
              !e.shiftKey &&
              !e.nativeEvent.isComposing
            ) {
              e.preventDefault();
              ask();
            }
          }}
        />
        <div className="ai-compose-actions">
          <span>Enter gửi · Shift+Enter xuống dòng</span>
          {status === "generating" ? (
            <button
              className="secondary"
              onClick={() =>
                worker.current?.postMessage({
                  type: "interrupt",
                } satisfies AIRequest)
              }
            >
              <Square size={13} /> Dừng trả lời
            </button>
          ) : (
            <button
              className="run-button"
              onClick={ask}
              disabled={!question.trim() || status !== "ready"}
            >
              <Send size={14} /> Hỏi AI
            </button>
          )}
        </div>
        <div className="ai-bottom">
          <span>Hội thoại chỉ giữ trong tab này.</span>
          <button
            disabled={
              isBusy || status === "unsupported" || status === "checking"
            }
            onClick={() => {
              setError("");
              setStatus("deleting");
              lastPing.current = Date.now();
              createWorker().postMessage({
                type: "delete-cache",
                fp16,
              } satisfies AIRequest);
            }}
            title="Xóa các tệp mô hình đã cache; không xóa code của bạn"
          >
            <Trash2 size={12} /> Xóa mô hình
          </button>
        </div>
      </div>
    </aside>
  );
}
function MessageBody({ text }: { text: string }) {
  const parts = text.split(/(```[^\n]*\n[\s\S]*?(?:```|$))/g);
  return (
    <div className="ai-message-body">
      {parts.map((part, i) =>
        part.startsWith("```") ? (
          <pre key={i}>
            <code>{part.replace(/^```[^\n]*\n/, "").replace(/```$/, "")}</code>
          </pre>
        ) : (
          <span key={i}>
            {part
              .split(/(`[^`\n]+`|\*\*[^*\n]+\*\*)/g)
              .map((segment, j) =>
                segment.startsWith("`") ? (
                  <code key={j}>{segment.slice(1, -1)}</code>
                ) : segment.startsWith("**") ? (
                  <strong key={j}>{segment.slice(2, -2)}</strong>
                ) : (
                  segment
                ),
              )}
          </span>
        ),
      )}
    </div>
  );
}
