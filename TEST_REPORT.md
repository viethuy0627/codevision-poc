# Báo cáo kiểm thử

## Sửa ngữ nghĩa C++, khôi phục lỗi và cập nhật an toàn

- **383** kiểm thử unit/integration; các ca stream mới khớp g++ C++17: cout/ternary/logical/arithmetic/shift, cin trong điều kiện/EOF, getline cập nhật cin. **29 bài mẫu + 68 trường hợp hợp lệ** đối chiếu stdout; thêm 7 chương trình mà cả preflight và g++ đều từ chối trước khi chạy. Lỗi trong nhánh chết/hàm chưa gọi không còn xuất output thành công.
- **25 lời giải / 200 ca chuẩn** khớp g++ C++17. Mỗi bài có 3 ca cơ bản và 5 ca sinh input khác nhau từ seed cố định. Oracle độc lập dùng Floyd–Warshall, vét cạn hoặc thuật toán khác; kiểm tra seed ổn định và không trùng input.
- **72 E2E** desktop/mobile Chromium trên production preview. Các ca mới giả lập lỗi localStorage và lỗi put IndexedDB sau khi chuẩn bị nhập: giữ nguyên đúng 20 ID lịch sử gốc và tất cả chuỗi localStorage trước nhập; journal tải được dưới dạng Backup JSON. Kiểm tra raw lịch sử/kho phục hồi sai schema, metadata vòng tham chiếu không làm hỏng export, Error Boundary vẫn xuất được raw, runtime chặn lỗi tĩnh và cout in đúng 1.
- Kiểm tra service worker **thật** qua proxy test cục bộ thay đổi nội dung script: waiting → nhấn lưu → activate → controllerchange → reload và giữ draft. Tab thứ hai không tự reload. Unit bổ sung trường hợp hai lần cập nhật liên tiếp, activation timeout, save thất bại, save đang chờ và cập nhật từ tab khác. Test proxy chỉ dùng trong kiểm thử, không có backend trong ứng dụng.
- Bàn đồ thị kiểm tra nguồn/đích và trọng số không âm, code Dijkstra thật, đường parent/dist từ snapshot, đổi đích xem hình, nhãn trọng số và body không tràn ngang. Đã xem ảnh desktop/mobile. Chưa benchmark thiết bị yếu hoặc kiểm thử Safari/iOS vật lý.
- Lint/type-check/build và audit: **0 vulnerabilities**. Không thêm dependency, dịch vụ/API trả phí hoặc cấu hình hosting mới. Các ca AI UI/privacy vẫn nằm trong E2E; không tải lại weights GPU.
- Giới hạn còn công khai: rollback đồng bộ khi lỗi có thể bắt được, không có atomic commit chung giữa localStorage/IDB khi máy tắt đột ngột; journal là fallback cục bộ và vẫn cần backup ngoài thiết bị. C++ tiếp tục là subset; preflight không thay compiler đầy đủ, cin độc lập đọc thiếu vẫn báo lỗi để học. Path đang chạy không được quảng cáo là shortest path cuối cùng. Cache chỉ giữ shell mới và một bản trước.

## Cập nhật độ bền dữ liệu và lộ trình 25 bài

- **335/335** unit/integration pass. Đối chiếu stdout **28 bài mẫu + 59 trường hợp hợp lệ** với g++ C++17; thêm aliases, scope, promotion/short-circuit của ?:, bitwise 32/64 bit và con trỏ input getline/cin. Đây là kiểm chứng các ca cụ thể, không phải conformance toàn C++.
- **25 lời giải / 75 ca chuẩn** được đối chiếu riêng với g++ C++17, gồm BFS/DFS/Dijkstra/topo, DP, tìm kiếm và trường hợp biên; mọi starter/solution không có diagnostics giả.
- **58/58 E2E** production preview: 29 desktop + 29 mobile Chromium. Ca mới tái hiện mất draft khi mở snippet/import .cpp; kiểm tra lịch sử/khôi phục/giới hạn 20, raw dữ liệu lỗi và reset có lưu bản gốc, storage quota, xung đột hai tab, focus modal/Tab/Escape, lọc đề và phản hồi ca biên, graph zoom/pan/node drag/keyboard/reset/binding/cha/cạnh vừa đọc/self-loop.
- Roundtrip compact-v1 cho 28 bài mẫu, đệ quy, reference, lỗi từng phần và output. Kiểm tra snapshot cũ không đổi, checkpoint, budget và từ chối tham chiếu hỏng. Fixture đệ quy có JSON compact dưới 55% JSON trace đầy đủ; đây không phải đo RAM heap hoặc benchmark chung. Cả 4 thuật toán so sánh chạy đúng với 16 phần tử đảo ngược và có trùng, không tăng guard chung.
- Lint, type-check, build, diff check pass; npm audit **0 vulnerabilities**. Không thêm dependency runtime, backend, API trả phí hoặc larger runner. PR chạy kiểm tra nhưng không deploy, quyền Pages/OIDC chỉ ở job deploy; Dependabot npm/Actions hàng tháng không auto-merge.
- Đã xem ảnh desktop/mobile và sửa bố cục binding, khả năng cuộn khung đồ thị. Nút xuất JSON nằm trước danh sách lịch sử. Quản lý storage kiểm tra cả lúc đọc và ghi; import backup cũ vẫn tương thích. Các kho raw lỗi xuất riêng, không nằm trong JSON.
- Giới hạn: lịch sử cục bộ không bảo đảm chống xóa dữ liệu; localStorage revision phát hiện xung đột nhưng không phải khóa giao dịch phân tán cho hai lượt ghi chính xác đồng thời. Persistent storage do browser quyết định. Linked List/BST vẫn là chỉ số; ?: là giá trị và còn giới hạn suy ra kiểu iterator; stream API chỉ có subset đã nêu. Chưa kiểm thử Safari/iOS vật lý. AI UI/privacy được kiểm tra lại; không tải lại mô hình GPU trong đợt sửa này.

## Cập nhật Bàn học, cấu trúc lồng nhau và duy trì dữ liệu

- **247/247** unit/integration pass local. **28 bài mẫu + 45 trường hợp hợp lệ** có stdout khớp g++ C++17, gồm vector lồng nhau, pair/map/set/min heap, arrow iterator, bản sao độc lập và chuyển entry map sang pair tường minh. Không suy rộng thành tương đương toàn bộ C++17.
- **40/40** E2E pass trên production preview, 20 desktop + 20 mobile Chromium. Ca mới kiểm tra bộ test nhiều input/diff, dừng Worker và phục hồi, bài tập/gợi ý/chấm chuẩn/tiến độ qua reload, so sánh C++ thật, breakpoint/step/watch/prediction, hình Graph/Linked List/BST và gợi ý editor/JSON backup/restore giữ bản nháp.
- 5 lời giải thực hành được chạy qua 15 ca chuẩn; 4 thuật toán so sánh được kiểm tra với dãy rỗng, một phần tử, trùng/âm, đảo ngược và xen kẽ. Bộ đếm ghi/so sánh có kiểm tra riêng. Merge Sort giới hạn 10 phần tử để giữ lịch sử trong ngân sách hiện tại.
- Guard mới: tổng ô dữ liệu đệ quy, iterator/reference ở lớp con sau khi cha reserve, const key của map kể cả auto copy/range-for, immutable set, map.at thiếu khóa, từ chối ghi/sort khoảng map/set. Runtime và kiểm tra tĩnh vẫn là tập con, CV/type system chưa thay thế compiler.
- Backup kiểm tra schema/giới hạn trước khi ghi, giữ draft cũ khi import và rollback các khóa gốc khi ghi thất bại. Regression test trình duyệt chờ reload khôi phục xong trước khi đọc localStorage, tránh lỗi navigation race của ca đầu.
- Lint, type-check, production build pass; audit **0 vulnerabilities**. Thêm dependency trực tiếp @codemirror/autocomplete (đã có trong dependency tree trước đó), không thêm dịch vụ trả phí/backend. Đã xem screenshot desktop/mobile của graph và trang so sánh.
- Giới hạn công khai: debugger phát lại trace; hình Linked List/BST dùng chỉ số, chưa có struct/pointer C++ tổng quát; map/set mô phỏng bằng dãy có thứ tự, invalidation bảo thủ; chưa đo conformance/hiệu năng toàn bộ STL. Mobile là Chromium giả lập, chưa phải Safari/iOS vật lý. AI UI/privacy vẫn được kiểm tra, không tải/chạy lại model GPU cho đợt sửa C++/bàn học này.

Hướng dẫn: [LEARNING.md](LEARNING.md), [MAINTENANCE.md](MAINTENANCE.md). Workflow tiếp tục kiểm tra trước deploy và E2E trực tiếp trên URL công khai sau deploy.

## Cập nhật DSA / STL

- **179/179** unit/integration pass local; compiler integration chạy g++ C++17 thật, stdout của **22 bài mẫu + 28 trường hợp STL** khớp interpreter. Các trường hợp bổ sung bao gồm vector copy/reference, thay đổi kích thước, sort/bounds/unique/remove, iterator, raw array, adapter, string ASCII và số nguyên 64 bit ngoài miền chính xác của Number.
- **26/26** E2E pass trên production preview: 13 desktop + 13 mobile Chromium. Ca mới kiểm tra vector tăng/giảm và rollback snapshot/capacity, stack/queue/max heap từ dữ liệu thật, đổi cấu trúc đang xem, tra cứu STL trên mobile, sao lưu bản nháp khi đổi bài, lỗi tên phương thức STL/const được gạch đỏ trước khi chạy và hiển thị long long không mất chữ số.
- Runtime guards: container rỗng, vượt 256 phần tử kể cả initializer list, chỉ số sai, const, iterator khác container hoặc mất hiệu lực, range-for bị thay đổi cấu trúc, overflow và vector<bool> reference không được hỗ trợ. Bài mới không có diagnostics giả.
- Lint, type-check/build production pass; dependency audit **0 vulnerabilities**. Không thêm dependency NPM; C++ STL subset được thực thi trong AST runtime, không nhúng compiler/native bridge.
- Đã xem screenshot desktop/mobile và sửa đường vào tra cứu bị ẩn trên mobile, bổ sung bộ chọn cấu trúc khi có nhiều container. Màn hình không tràn ngang. Cây heap giới hạn 31 nút đầu và công khai giới hạn; bảng Biến chứa tất cả phần tử.
- Giới hạn: không tương đương toàn bộ C++17/STL, chỉ container một chiều, chưa có map/set/struct/pointer tổng quát, capacity mô phỏng, string access chỉ ASCII. Chưa test Safari/Firefox hoặc thiết bị mobile vật lý. Các ca AI UI/privacy được giữ trong E2E; không chạy lại inference GPU/model download cho thay đổi chỉ ở C++/UI này.

Ngày thực hiện: 2026-12-28. Mọi kết quả dưới đây chỉ được cập nhật sau khi lệnh chạy thật.

## Cập nhật Hỏi AI cục bộ

- **90/90** unit/integration pass local, gồm 7 ca mới cho AI context, cắt code dài, lịch sử/câu hỏi, ghim revision và network GET/HEAD tới model đã chọn.
- **18/18** E2E pass local trên production preview, 9 desktop + 9 mobile; 4 ca mới xác nhận mở AI không tải weights/gửi code, và thiếu WebGPU vẫn chạy C++ bình thường.
- **GPU thật, Chromium đầy đủ + NVIDIA:** mô hình Qwen2.5-Coder 1.5B đã tải/nạp và sinh câu trả lời tiếng Việt thật. Hỏi `x=5; x+=3` nhận giải thích kết quả **8**. Đổi code hiện tại thành `int birds=37`, bật đính kèm rồi ngắt mạng, hỏi giá trị khởi tạo nhận **37**. Thao tác Dừng trả lời đã ngắt generation thành công.
- Test GPU đo được **0 external requests trong lúc inference** và **0 non-GET external requests** trong phiên kiểm thử. Các tải tệp model trước khi inference là GET công khai, không chứa prompt/code.
- Đã chạy lại GPU test trên **https://viethuy0627.github.io/codevision-poc/** sau khi dừng localhost: model nạp thành công, trả lời bằng tiếng Việt với kết quả 8; đọc code đính kèm và trả lời 37 khi offline; Dừng trả lời pass. Log ngày 2026-12-28 10:03 UTC xác nhận `inferenceRequests: []`, `remoteNonGet: []`.
- Script GPU chờ có token trong câu trả lời mới rồi chờ generation kết thúc trước khi kiểm tra nội dung; không coi nút Hỏi AI còn hiển thị trước khi UI cập nhật là dấu hiệu đã trả lời xong.
- Script lặp lại: `npm run test:ai`; output JSON/screenshot trong `test-results` (gitignored). Có thể dùng `AI_BASE_URL` để kiểm tra deployment. Test GPU thật không chạy trên CI runner không GPU; E2E UI/nhánh không hỗ trợ không được tính là test inference.
- Lint, type-check, production build pass; audit **0 vulnerabilities**. Chưa benchmark độ chính xác AI tổng quát, chưa test inference trên mọi GPU/driver/trình duyệt. Model nhỏ vẫn có thể sai; README/AI_LOCAL.md và UI công khai yêu cầu WebGPU, bộ nhớ, download khoảng 869 MB và giới hạn context.

## Cập nhật editor theo VS Code

- **83/83** unit/integration pass local, gồm 32 ca phân tích tĩnh mới; 10 bài mẫu không có cảnh báo giả. Kiểm tra scope, vị trí token/dòng, tên biến/hàm, arity, lvalue, kiểu dữ liệu cơ bản, lỗi cú pháp, dấu chấm phẩy, syntax ngoài MVP và giới hạn diagnostics.
- **14/14** E2E pass local trên production preview, 7 desktop + 7 mobile. Ca mới kiểm tra Tab tới tab stop 4 cột ngay tại con trỏ, Tab/Shift+Tab nhiều dòng, Enter giữ lề, focus không nhảy khi Tab, Esc rồi Tab thoát editor, bảng màu/font, lỗi hiện ngay khi gõ và tự hết sau sửa.
- Linter chỉ phân tích AST trong Worker riêng; test xác nhận code có input, vòng lặp vô hạn và đệ quy không bị thực thi trong quá trình kiểm tra tĩnh.
- Các ca E2E mới được chạy lại trong CI cả trước deploy và trực tiếp trên URL công khai sau deploy. Trạng thái và log từng lần chạy: https://github.com/viethuy0627/codevision-poc/actions.
- Giới hạn hiện tại: parser báo lỗi cú pháp đầu tiên; semantic checks cơ bản, không thay thế clangd/compiler C++ đầy đủ. Tính năng C++ đã biết nhưng ngoài MVP là cảnh báo vàng.

## Kết quả bàn giao MVP đầu tiên đã xác minh

Website: **https://viethuy0627.github.io/codevision-poc/** — HTTPS, HTTP 200.

| Phạm vi                            | Kết quả thực tế                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------- |
| Lint, TypeScript, production build | Pass local và GitHub-hosted Ubuntu runner                                               |
| Unit/integration                   | **51/51 pass** local và CI                                                              |
| Đối chiếu compiler                 | **10/10 bài mẫu** stdout khớp g++ `-std=c++17 -Wall -Wextra`                            |
| Chromium production preview        | **10/10 pass**, 5 desktop + 5 mobile; local và CI                                       |
| Chromium website công khai         | **10/10 pass** sau khi dừng server localhost; 22,2 giây                                 |
| Offline                            | Desktop/mobile: cache → ngắt mạng → reload → chạy C++ và nhận output đúng               |
| Dependency audit                   | **0 vulnerabilities** local và CI                                                       |
| Browser và riêng tư                | Không pageerror trong ca thực thi chính; ca sửa/chạy code không có request ngoài origin |

Bằng chứng CI/deployment đầu tiên: https://github.com/viethuy0627/codevision-poc/actions/runs/52262644039 (success, 1 phút 15 giây). Các commit tiếp theo: https://github.com/viethuy0627/codevision-poc/actions. Pipeline có thêm browser smoke test URL công khai sau mỗi deploy.

## Engine và compiler

Lần chạy đầu: **49/49 test pass**, Vitest 5.1.2, gồm unit/integration, thay đổi dữ liệu Bubble Sort, control flow, short circuit, phạm vi biến, input/output, string/scalar, tham trị, đệ quy, snapshot độc lập, parser và các guard/error.

10/10 bài mẫu đã compile với g++ C++17 và đối chiếu stdout thành công (một integration test duyệt cả 10). g++ chạy trên máy local; CI chạy lại nếu g++ có sẵn. Không suy rộng kết quả này thành tương đương toàn bộ C++.

## Browser

Lần đầu: 4/6 pass. Phát hiện draft lưu có độ trễ gây mất stdin khi reload ngay; đã sửa sang lưu tức thời và regression test pass. Một lần cold navigation dev server timeout không tái hiện trên production preview hoặc website đã deploy. Các ca cuối đã được chạy lại thực tế, không bỏ qua lỗi để đánh dấu thành công.

Các ca: timeline/tiến-lùi/play/pause/tốc độ/output/input/reload; snippet CRUD/theme/hướng dẫn; sửa code/lỗi vượt chỉ số/reset/private requests. Chạy trên Chromium desktop và mobile giả lập iPhone 13; không tương đương kiểm thử Safari/iOS vật lý.

## Chất lượng và bảo mật

Lint và type-check/build đã chạy thành công trước khi bổ sung offline. Dependency audit sau nâng cấp Vitest: **0 vulnerabilities**. Không eval/Function, không expose host API cho C++; worker watchdog và guard có test. Kiểm tra request ngoài origin và pageerror được đưa vào E2E. Chưa có pentest độc lập hoặc fuzzing diện rộng.

## Kết quả trước triển khai

- **51/51** unit/integration pass; bổ sung ca từ chối Unicode char và tràn float.
- **10/10** Chromium E2E pass trên production preview, 5 desktop + 5 mobile: các ca trên, import/export, tìm bài mẫu, vòng lặp vô hạn/phục hồi, offline reload rồi chạy code.
- Lỗi offline do cache Vary/Origin đã sửa và kiểm thử lại thành công.
- Lint, type-check và build production thành công; audit **0 vulnerabilities**.
- Đã xem screenshot desktop/mobile và xác nhận trang không tràn ngang. Chưa kiểm thử trình duyệt Safari/Firefox hoặc thiết bị vật lý.

Các giới hạn: mobile là Chromium giả lập, chưa phải Safari/iOS vật lý; chưa kiểm thử Firefox/WebKit, fuzzing diện rộng, pentest độc lập hoặc tương đương toàn bộ chuẩn C++. Kiểm tra semantic chủ yếu ở runtime. Kết quả không suy rộng sang cú pháp chưa hỗ trợ.
