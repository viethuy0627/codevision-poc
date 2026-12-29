# Kiến trúc

Static React + TypeScript + Vite. CodeMirror 6 cho editor, SVG icon từ Lucide, CSS cho hoạt ảnh, không CDN/font bên ngoài. C++ là adapter duy nhất đang hoạt động.

```text
Editor + stdin → Worker → Tokenizer → Recursive-descent / Pratt parser → AST
  → Runtime (scope + call frames + typed cells + guards)
  → CompactTrace (pool + deltas + checkpoints) → RunResult decoder → Timeline → Visualization + Variables + Memory + Stack + Console
```

`src/engine/types.ts` định nghĩa LanguageAdapter, AST và schema trace dùng chung. Token có dòng/cột; parser phân tích cú pháp, không dùng regex để giả lập chương trình. Regex chỉ phục vụ phân loại ký tự, directive cho phép và input số. Interpreter duyệt AST, quản lý scope bằng Map, phép chia nguyên, chuyển kiểu, mảng, lời gọi hàm và đệ quy. Kiểm tra khai báo, kiểu và truy cập được thực hiện khi chạy; chưa có pass semantic analysis tĩnh đầy đủ.

Editor còn dùng `diagnostics.worker.ts` và `diagnostics.ts`: phân tích tĩnh AST, scope/symbol và chữ ký hàm, hoàn toàn không gọi Runtime. CodeMirror lint debounce 220ms, hủy worker phân tích cũ khi cần, watchdog 3 giây, kiểm tra source còn trùng trước khi nhận kết quả để tránh lỗi cũ xuất hiện trên code mới. Parser hiện trả lỗi cú pháp đầu tiên; khi parse thành công, semantic walker có thể trả tối đa 100 diagnostics. Hỗ trợ cú pháp và các lỗi semantic cơ bản, chưa thay thế clangd hoặc compiler C++ đầy đủ. Diagnostics không tự mở panel hay chuyển con trỏ khi đang gõ.

Mỗi TraceStep có ID, dòng/cột, loại sự kiện, scope, biến trước/sau, khung hàm, danh sách ô thay đổi, kết quả điều kiện, truy cập mảng, output tích lũy và giải thích tiếng Việt. Snapshot sao chép dữ liệu mảng/biến, không tham chiếu tới cell đang thay đổi. Điều khiển tiến/lùi chọn snapshot, không thực thi đảo ngược. Một bước là sự kiện ngữ nghĩa, không nhất thiết một dòng hay một phép CPU.

Explanation Engine nằm trong runtime: template có giá trị thật tại khai báo, điều kiện, swap, input/output và return. Không suy đoán Big O cho code tùy ý. Các complexity note chỉ thuộc bài mẫu cố định. Các chỉ số điều kiện/ghi/hoán đổi là số sự kiện trong trace, không phải mô hình chi phí CPU.

Mô hình bộ nhớ dùng ID ô và địa chỉ minh họa; không mô phỏng ABI, kích thước byte, allocator hay địa chỉ vật lý. Biến biến mất khi scope/hàm kết thúc; xem bước trước return để quan sát trạng thái cuối của local.

## Thư viện DSA và dữ liệu động

STL dùng chung manifest `library.ts` cho header, container và chữ ký phương thức; parser, static diagnostics và runtime đều sử dụng manifest này. Vector/adapter được lưu bằng typed sequence; priority_queue thực hiện heapify khi push/pop. Thuật toán chạy trên khoảng iterator với guard và kiểm tra const. sort/stable_sort là một sự kiện thư viện, comparator do người học định nghĩa vẫn chạy qua interpreter và có call stack. Không tuyên bố số phép so sánh giống một implementation STL cụ thể.

Tham chiếu trỏ vào typed cell/offset; mỗi thay đổi cấu trúc ghi revision và vị trí bắt đầu mất hiệu lực để phát hiện iterator/element reference không hợp lệ. Với stack/queue/string, mô hình invalidation bảo thủ hơn C++ chuẩn; chưa cam kết giữ reference sau thay đổi cấu trúc. Vector capacity dùng chiến lược mô phỏng tăng gấp đôi, có thể reserve; không mô phỏng allocator thực. `long long` và `size_t` dùng BigInt nội bộ, snapshot đổi thành chuỗi thập phân để serialize mà không mất chữ số. UI dựa vào type để hiển thị số lớn không có dấu nháy. Snapshot thêm container/capacity/readonly/referenceTo; mỗi mảng được sao chép, không sửa lại lịch sử.

`ContainerView.tsx` render stack dọc, queue ngang và cây max heap từ mảng heap thật. Cây giới hạn 31 nút đầu để dễ đọc, có chú thích và toàn bộ dữ liệu trong bảng Biến. `LibraryReference.tsx` liệt kê API đã thực thi; không quảng cáo toàn bộ header STL chỉ vì include được chấp nhận. App dùng một luồng mở tài liệu cho mẫu/snippet/lời giải/tệp/lịch sử, cất bản hiện tại trước khi đổi, chặn thao tác cạnh tranh khi đang cất.

## Ranh giới an toàn

Worker bảo vệ khả năng phản hồi của UI; không coi Worker là sandbox đủ mạnh để chạy JavaScript bất kỳ. Bảo vệ chính là interpreter khép kín: không eval/Function, không chuyển tên hàm thành host function, không expose DOM/fetch/storage/process. Chương trình chỉ truy cập typed cells nội bộ. CSP hạn chế script/worker/connection cùng origin. Người dùng cùng origin vẫn có quyền kiểm soát ứng dụng trong trình duyệt của chính họ; đây không phải môi trường chống người dùng kiểm soát DevTools.

Guard: 30k ký tự code; parser depth 100; 2.500 trace events; 50k operations; 2,5 giây runtime kiểm tra tại mỗi operation; watchdog main thread hủy Worker sau 6 giây; 40 frames; 256 phần tử/mảng; 2.000 cell dữ liệu; 12 MB ước lượng JSON UTF-16 pool/delta/checkpoint trace; output 10k ký tự; chuỗi 2.048 ký tự. Stop terminate worker ngay.

Không gửi source/input lên server. localStorage giữ draft, snippet, theme; không lưu trace. IndexedDB lưu tối đa 20 phiên bản và 10 bản gốc dữ liệu lỗi. Không analytics/cookie đăng nhập/database máy chủ. Service worker production cache tài nguyên ứng dụng (không cache code người dùng), theo content hash; cache cũ được dọn khi phiên bản mới activate. Module Worker cùng origin; tất cả tài nguyên cần chạy có trong build.

AI tùy chọn dùng `src/ai/Assistant.tsx` (lazy UI), `ai.worker.ts` (WebLLM local GPU), context/model/network modules. Không tải model khi chỉ mở website/drawer. Network cho AI chỉ GET/HEAD tệp công khai đã ghim; code và prompt không ra máy chủ. CSP cho phép WASM và kết nối tới kho model/CDN cần thiết. Worker model ~6 MB được loại khỏi shell precache và chỉ tải khi người dùng chọn. Model weights không nằm trong build. Xem AI_LOCAL.md.

## Bàn học, compound cells và replay debugger

Các phần tử compound chứa typed child cell riêng. Cast/copy clone đệ quy để vector(n,row), assign(n,row) và truyền giá trị không chia sẻ hàng ngoài ý muốn. Tham chiếu/iterator tới child giữ ancestry của các container cha; validation kiểm tra revision ở mỗi lớp. Pair có slot type riêng và metadata khóa const cho entry map, gồm auto copy/range-for. Map/set dùng sequence sắp xếp để mô phỏng logic API; không mô phỏng cân bằng cây hoặc bảo đảm độ phức tạp của STL thực. Invalidation map/set bảo thủ hơn chuẩn, công khai trong tài liệu. Snapshot serialize đệ quy, không chứa child-cell object hay vòng tham chiếu.

`debug.ts` tìm snapshot kế tiếp theo dòng, frame ID và depth. `Debugger.tsx` điều khiển phát lại, điểm dừng, watch và dự đoán. Worker vẫn tạo trace trước, không tạm dừng process native hoặc cho thay đổi state giữa chừng. CodeMirror gutter nhận breakpoint qua StateEffect; thay source xóa breakpoint. Completion là source riêng, dùng AST khi parse được và mẫu khai báo khi đang viết dở; không chạy code.

`run-client.ts` tạo Worker độc lập cho mỗi ca, AbortSignal và watchdog terminate. `Toolbox.tsx` chạy suite tuần tự, không giữ mọi trace trong bộ nhớ; chỉ giữ output/kết quả, tạo lại trace khi người học chọn xem một ca. Grading bài chuẩn độc lập với test tự sửa. `learning.ts` và `practice.ts` chứa 25 đề, gợi ý, starter, test và code thuật toán so sánh; mọi bộ đếm so sánh/ghi nằm trong code C++ có thể xem được. `workspace.ts` kiểm tra backup trước khi ghi, merge snippet theo code/input, sửa ID trùng và rollback các khóa được quản lý nếu lỗi ghi.

`StructureInspector.tsx` ràng buộc rõ các biến để vẽ danh sách kề hoặc liên kết chỉ số, có giới hạn nút/cạnh; không suy đoán struct/pointer từ tên biến. `CollectionView.tsx` hiển thị compound snapshots, `display.ts` giữ định dạng kiểu khi số 64 bit serialize thành string. Tất cả tài nguyên mới được đưa vào shell offline; weights AI vẫn opt-in và không nằm trong backup.

## Mở rộng

Thêm adapter thực thi thật trả RunResult theo schema hiện tại, cùng kiểm thử đối chiếu. Runtime lớn nên lazy-load. Chỉ thêm lựa chọn ngôn ngữ khi adapter hoạt động. Tiếp theo nên tách explanation/semantic analysis thành module riêng và bổ sung property-based differential tests.

## Lưu trữ và trace dạng gọn

`TraceRecorder` intern snapshot theo giá trị đầy đủ (kể cả type/readonly/reference metadata), chia sẻ đối tượng không đổi và tạo sự kiện set/remove/order, output append, stack dùng ID. Có checkpoint mỗi 64 sự kiện. Worker gửi compact-v1, UI giải mã về RunResult dùng chung; bước trước/sau và stack chia sẻ pool bất biến. Timeline vẫn giữ các mảng tham chiếu của mọi bước để replay trực tiếp; chưa phải stream lazy hoặc phép đo RAM heap thực. Test roundtrip kiểm tra mọi bài mẫu, đệ quy, output và lỗi từng phần.

`workspace.ts` kiểm tra schema ngay khi đọc localStorage; mục lỗi bị chặn ghi và raw được cất qua `archive.ts`, chỉ đặt lại sau khi transaction phục hồi hoàn tất. `useDraftPersistence.ts` gắn revision/writer, đọc lại trước khi ghi và nghe storage event để phát hiện thay đổi từ tab khác. Đây là phát hiện xung đột cục bộ, không phải đồng bộ phân tán hoặc cam kết khóa giao dịch localStorage giữa hai tab ghi đúng cùng thời điểm. Lịch sử IndexedDB dùng transaction readwrite, dedupe bản liên tiếp, prune còn 20.

`Modal.tsx` đặt nền inert, focus ban đầu, vòng Tab/Shift+Tab, Escape và trả focus. `view-settings.ts` nhớ binding của 20 biến theo scope/name/type, nằm trong backup. Graph highlight cạnh theo access thật và đường cha theo mảng được người học chọn; kéo hình không thay đổi dữ liệu C++.

## Preflight, khôi phục và cập nhật an toàn

Runtime gọi analyzeSource trước khi parse/execute; error chặn mọi side effect, warning của tính năng ngoài subset vẫn dẫn tới lỗi parser/runtime rõ ràng. Stream dùng Expr binary với type istream/ostream, không parse phần cout thành một biểu thức ưu tiên thấp giả. Output phát từng insertion; cin/getline dùng con trỏ input và trạng thái bool của stream.

archive-schema.ts kiểm tra dữ liệu nhận từ IDB và backup. Reader cách ly bản sai kiểu bằng transaction lưu bản gốc trước khi xóa mục hỏng, rồi chỉ trả record đã kiểm tra cho React. Import giữ journal dạng Backup v1 trong recovery, chuẩn bị/validate trước, transaction revisions bao quanh callback đồng bộ ghi localStorage; nếu abort thì rollback các khóa gốc. Journal hỗ trợ phục hồi khi rollback bị trình duyệt từ chối hoặc bị gián đoạn. Đây chưa phải atomic commit xuyên API/chống hai tab ghi chính xác đồng thời.

ErrorBoundary ở root có màn hình phục hồi và xuất raw localStorage; không tự xóa dữ liệu hay gửi log code ra server. SiteUpdates theo dõi waiting/controllerchange, chờ preserveCurrent trước khi nhắn CV_ACTIVATE_UPDATE, chỉ reload tab đã yêu cầu. App body inert trong giai đoạn lưu/kích hoạt. Service worker giữ cache shell mới + một cache trước và thử cache cũ cho asset có hash.

lesson-cases.ts tạo 5 ca thêm/lesson từ PRNG seed cố định, oracle dùng cách độc lập (Floyd–Warshall cho graph, vét cạn LIS/balo/topo, BFS đổi xu). CI đối chiếu toàn bộ 200 ca với g++. GraphLab sinh code/đầu vào, không chạy Dijkstra bằng JavaScript để thay trace; graph-model chỉ kiểm tra cạnh và truy đường parent.
